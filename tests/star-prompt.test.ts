import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  STAR_PROMPT_EXPOSURE_MS,
  STAR_PROMPT_KEY,
  STAR_PROMPT_SNOOZE_MS,
  claimStarInvite,
  dismissStarPrompt,
  markStarPromptShown,
  markStarPromptStarred,
  readStarPromptState,
  resetStarPromptForTests,
  snoozeStarPrompt,
  starInviteEligible,
} from '../src/client/starPrompt'

const DAY = 24 * 60 * 60 * 1000
const T0 = 1_800_000_000_000

function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() { return values.size },
    clear() { values.clear() },
    getItem(key: string) { return values.get(key) ?? null },
    key(index: number) { return Array.from(values.keys())[index] ?? null },
    removeItem(key: string) { values.delete(key) },
    setItem(key: string, value: string) { values.set(key, String(value)) },
  }
}

let storage: Storage

beforeEach(() => {
  resetStarPromptForTests()
  storage = memoryStorage()
  vi.stubGlobal('localStorage', storage)
})

afterEach(() => {
  resetStarPromptForTests()
  vi.unstubAllGlobals()
})

describe('Star invitation state', () => {
  it('uses a 30-day cooldown and a 1500 ms exposure window, with no lifetime cap', () => {
    expect(STAR_PROMPT_SNOOZE_MS).toBe(30 * DAY)
    expect(STAR_PROMPT_EXPOSURE_MS).toBe(1500)
    expect(starInviteEligible(T0)).toBe(true)
    expect(claimStarInvite(T0)).toBe(true)
    // Only the exposure timer counts a show.
    markStarPromptShown(T0 + STAR_PROMPT_EXPOSURE_MS)
    expect(readStarPromptState()).toEqual({
      shown: 1,
      lastShownAt: T0 + STAR_PROMPT_EXPOSURE_MS,
      snoozeUntil: T0 + STAR_PROMPT_EXPOSURE_MS + STAR_PROMPT_SNOOZE_MS,
      starred: false,
      dismissed: false,
    })
  })

  it('allows one invitation per page load even after the cooldown expires', () => {
    expect(claimStarInvite(T0)).toBe(true)
    markStarPromptShown(T0)
    expect(claimStarInvite(T0 + STAR_PROMPT_SNOOZE_MS * 3)).toBe(false)
    resetStarPromptForTests()
    expect(claimStarInvite(T0 + STAR_PROMPT_SNOOZE_MS - 1)).toBe(false)
    expect(claimStarInvite(T0 + STAR_PROMPT_SNOOZE_MS)).toBe(true)
    // No 2-show cap: after each cooldown a new invitation is possible.
    resetStarPromptForTests()
    expect(claimStarInvite(T0 + STAR_PROMPT_SNOOZE_MS * 4)).toBe(true)
  })

  it('does not count or cool down an invitation closed before the exposure window', () => {
    expect(claimStarInvite(T0)).toBe(true)
    // E.g. Esc at 800 ms: nothing is written, so the next visit can invite again.
    expect(readStarPromptState()).toEqual({ shown: 0, starred: false, dismissed: false })
    resetStarPromptForTests()
    expect(claimStarInvite(T0 + 60_000)).toBe(true)
  })

  it('restarts the cooling period when the user chooses maybe later', () => {
    const later = T0 + 5 * 60 * 1000
    snoozeStarPrompt(later)
    expect(readStarPromptState().snoozeUntil).toBe(later + STAR_PROMPT_SNOOZE_MS)
    expect(starInviteEligible(later + 1)).toBe(false)
    expect(starInviteEligible(later + STAR_PROMPT_SNOOZE_MS)).toBe(true)
  })

  it('stops for good after the GitHub Star link or 不再提示', () => {
    markStarPromptStarred()
    expect(readStarPromptState()).toMatchObject({ starred: true, dismissed: false })
    expect(starInviteEligible(T0 + STAR_PROMPT_SNOOZE_MS * 10)).toBe(false)
    dismissStarPrompt()
    expect(readStarPromptState()).toMatchObject({ dismissed: true })
    expect(starInviteEligible(T0 + STAR_PROMPT_SNOOZE_MS * 10)).toBe(false)
  })

  it('treats missing, corrupt or hostile storage as a fresh state', () => {
    expect(readStarPromptState()).toEqual({ shown: 0, starred: false, dismissed: false })
    for (const raw of ['{broken', 'null', '[]', JSON.stringify({ shown: 'many', snoozeUntil: 'soon', starred: 'yes' })]) {
      storage.setItem(STAR_PROMPT_KEY, raw)
      expect(readStarPromptState()).toEqual({ shown: 0, starred: false, dismissed: false })
    }
    expect(starInviteEligible(T0)).toBe(true)
  })
})
