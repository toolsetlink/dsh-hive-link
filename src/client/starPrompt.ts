import { asRecord, numOf } from '../shared/value'
import { readLocal, writeLocal } from './utils'

export const STAR_PROMPT_KEY = 'dsh-hive.starPrompt'
/** One invitation per 30 days; there is no lifetime cap any more. */
export const STAR_PROMPT_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000
/** An invitation only counts as shown once it stayed visible this long. */
export const STAR_PROMPT_EXPOSURE_MS = 1500

export interface StarPromptState {
  /** Invitations that actually stayed visible for the exposure window. */
  shown: number
  lastShownAt?: number
  /** Cooldown end; written at show time and by “maybe later”. */
  snoozeUntil?: number
  /** Set after the GitHub Star link is used; never invite again. */
  starred: boolean
  /** Set by “don't ask again”; never invite again. */
  dismissed: boolean
}

const EMPTY: StarPromptState = { shown: 0, starred: false, dismissed: false }

// One invitation per page load: the settings card and the About panel share it.
let invitedInPage = false

function stateOf(raw: string | null): StarPromptState {
  if (raw === null || raw.trim() === '') return { ...EMPTY }
  try {
    const rec = asRecord(JSON.parse(raw))
    if (rec === null) return { ...EMPTY }
    const shown = numOf(rec.shown)
    const lastShownAt = numOf(rec.lastShownAt)
    const snoozeUntil = numOf(rec.snoozeUntil)
    return {
      shown: shown === undefined ? 0 : Math.floor(shown),
      ...(lastShownAt === undefined ? {} : { lastShownAt }),
      ...(snoozeUntil === undefined ? {} : { snoozeUntil }),
      starred: rec.starred === true,
      dismissed: rec.dismissed === true,
    }
  } catch {
    return { ...EMPTY }
  }
}

export function readStarPromptState(): StarPromptState {
  return stateOf(readLocal(STAR_PROMPT_KEY))
}

function writeStarPromptState(state: StarPromptState): void {
  writeLocal(STAR_PROMPT_KEY, JSON.stringify(state))
}

/** Cooldown and permanent opt-outs. The guide gate lives with the caller. */
export function starInviteEligible(now = Date.now(), state = readStarPromptState()): boolean {
  if (state.starred || state.dismissed) return false
  if (state.snoozeUntil !== undefined && now < state.snoozeUntil) return false
  return true
}

/**
 * Claim this page's single invitation slot. Returns false when the cooldown is
 * active or the slot was already used, so two surfaces never invite twice.
 */
export function claimStarInvite(now = Date.now()): boolean {
  if (invitedInPage) return false
  if (!starInviteEligible(now)) return false
  invitedInPage = true
  return true
}

/**
 * Count the invitation after it stayed visible for the exposure window. Esc or
 * closing earlier leaves no trace, so it can appear again on the next visit.
 */
export function markStarPromptShown(now = Date.now()): void {
  const state = readStarPromptState()
  writeStarPromptState({
    ...state,
    shown: state.shown + 1,
    lastShownAt: now,
    snoozeUntil: now + STAR_PROMPT_SNOOZE_MS,
  })
}

/** “Maybe later”: wait another 30 days from the dismissal. */
export function snoozeStarPrompt(now = Date.now()): void {
  const state = readStarPromptState()
  writeStarPromptState({ ...state, snoozeUntil: now + STAR_PROMPT_SNOOZE_MS })
}

/** The primary GitHub Star link was used: stop inviting for good. */
export function markStarPromptStarred(): void {
  const state = readStarPromptState()
  writeStarPromptState({ ...state, starred: true, snoozeUntil: undefined })
}

/** “Don't ask again”: stop inviting for good. */
export function dismissStarPrompt(): void {
  const state = readStarPromptState()
  writeStarPromptState({ ...state, dismissed: true, snoozeUntil: undefined })
}

/** Test seam: allow another invitation within the same page load. */
export function resetStarPromptForTests(): void {
  invitedInPage = false
}
