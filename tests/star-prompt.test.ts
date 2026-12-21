import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  STAR_PROMPT_KEY,
  STAR_PROMPT_MAX_SHOWS,
  STAR_PROMPT_SNOOZE_MS,
  claimStarPrompt,
  dismissStarPrompt,
  markStarPromptStarred,
  readStarPromptState,
  resetStarPromptForTests,
  shouldShowStarPrompt,
  snoozeStarPrompt,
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

describe('Star prompt state', () => {
  it('shows once, persists the show, cools down for 14 days and stops after two prompts', () => {
    expect(STAR_PROMPT_SNOOZE_MS).toBe(14 * DAY)
    expect(STAR_PROMPT_MAX_SHOWS).toBe(2)
    expect(shouldShowStarPrompt(T0)).toBe(true)
    expect(claimStarPrompt(T0)).toBe(true)
    expect(readStarPromptState()).toEqual({
      shown: 1, lastShownAt: T0, snoozeUntil: T0 + STAR_PROMPT_SNOOZE_MS, starred: false, dismissed: false,
    })
    expect(claimStarPrompt(T0 + 1000)).toBe(false)
    // Even after the cooldown expires, one page load never shows a second time.
    expect(claimStarPrompt(T0 + STAR_PROMPT_SNOOZE_MS)).toBe(false)
    resetStarPromptForTests()
    expect(claimStarPrompt(T0 + STAR_PROMPT_SNOOZE_MS - 1)).toBe(false)
    expect(claimStarPrompt(T0 + STAR_PROMPT_SNOOZE_MS)).toBe(true)
    expect(readStarPromptState().shown).toBe(2)
    resetStarPromptForTests()
    expect(claimStarPrompt(T0 + STAR_PROMPT_SNOOZE_MS * 4)).toBe(false)
    expect(shouldShowStarPrompt(T0 + STAR_PROMPT_SNOOZE_MS * 4)).toBe(false)
  })

  it('restarts the cooling period when the user chooses maybe later', () => {
    expect(claimStarPrompt(T0)).toBe(true)
    const later = T0 + 5 * 60 * 1000
    snoozeStarPrompt(later)
    expect(readStarPromptState().snoozeUntil).toBe(later + STAR_PROMPT_SNOOZE_MS)
    resetStarPromptForTests()
    expect(claimStarPrompt(later + STAR_PROMPT_SNOOZE_MS - 1)).toBe(false)
    expect(claimStarPrompt(later + STAR_PROMPT_SNOOZE_MS)).toBe(true)
  })

  it('stops after the GitHub Star link was used', () => {
    expect(claimStarPrompt(T0)).toBe(true)
    markStarPromptStarred()
    expect(readStarPromptState().starred).toBe(true)
    resetStarPromptForTests()
    expect(claimStarPrompt(T0 + STAR_PROMPT_SNOOZE_MS * 10)).toBe(false)
  })

  it('stops forever after 不再提示', () => {
    expect(claimStarPrompt(T0)).toBe(true)
    dismissStarPrompt()
    expect(readStarPromptState()).toMatchObject({ dismissed: true, starred: false })
    resetStarPromptForTests()
    expect(claimStarPrompt(T0 + STAR_PROMPT_SNOOZE_MS * 10)).toBe(false)
  })

  it('treats missing, corrupt or hostile storage as a fresh state', () => {
    expect(readStarPromptState()).toEqual({ shown: 0, starred: false, dismissed: false })
    for (const raw of ['{broken', 'null', '[]', JSON.stringify({ shown: 'many', snoozeUntil: 'soon', starred: 'yes' })]) {
      storage.setItem(STAR_PROMPT_KEY, raw)
      resetStarPromptForTests()
      expect(readStarPromptState()).toEqual({ shown: 0, starred: false, dismissed: false })
    }
    expect(claimStarPrompt(T0)).toBe(true)
  })

  it('does not prompt again when storage already records the cap or a dismissal', () => {
    storage.setItem(STAR_PROMPT_KEY, JSON.stringify({ shown: 2, starred: false, dismissed: false }))
    resetStarPromptForTests()
    expect(claimStarPrompt(T0)).toBe(false)
    storage.setItem(STAR_PROMPT_KEY, JSON.stringify({ shown: 0, starred: false, dismissed: true }))
    resetStarPromptForTests()
    expect(claimStarPrompt(T0)).toBe(false)
  })
})
