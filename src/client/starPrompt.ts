import { readLocal, writeLocal } from './utils'

export const STAR_PROMPT_KEY = 'dsh-hive.starPrompt'
export const STAR_PROMPT_SNOOZE_MS = 14 * 24 * 60 * 60 * 1000
export const STAR_PROMPT_MAX_SHOWS = 2

export interface StarPromptState {
  /** How many times the prompt has actually been shown. */
  shown: number
  lastShownAt?: number
  /** A provisional snooze is written at show time, so an abandoned prompt still waits. */
  snoozeUntil?: number
  /** Set after the primary GitHub Star link is used; never prompt again. */
  starred: boolean
  /** Set by “不再提示”; never prompt again. */
  dismissed: boolean
}

const EMPTY: StarPromptState = { shown: 0, starred: false, dismissed: false }

// Closing and reopening settings in one page load must not show the prompt twice.
let shownInPage = false

function finiteOf(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

function stateOf(raw: string | null): StarPromptState {
  if (raw === null || raw.trim() === '') return { ...EMPTY }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return { ...EMPTY }
    const rec = parsed as Record<string, unknown>
    const shown = finiteOf(rec.shown)
    const lastShownAt = finiteOf(rec.lastShownAt)
    const snoozeUntil = finiteOf(rec.snoozeUntil)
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

function eligible(state: StarPromptState, now: number): boolean {
  if (state.starred || state.dismissed) return false
  if (state.shown >= STAR_PROMPT_MAX_SHOWS) return false
  if (state.snoozeUntil !== undefined && now < state.snoozeUntil) return false
  return true
}

export function shouldShowStarPrompt(now = Date.now(), state = readStarPromptState()): boolean {
  return eligible(state, now)
}

/**
 * Claim the one prompt slot for this page load. On success this records the
 * show, increments the cap and starts the 14-day cooling period immediately,
 * so abandoning the dialog still cannot turn into repeated prompts.
 */
export function claimStarPrompt(now = Date.now()): boolean {
  if (shownInPage) return false
  const state = readStarPromptState()
  if (!eligible(state, now)) return false
  shownInPage = true
  writeStarPromptState({
    ...state,
    shown: state.shown + 1,
    lastShownAt: now,
    snoozeUntil: now + STAR_PROMPT_SNOOZE_MS,
  })
  return true
}

/** “以后再说” / close / backdrop: wait another 14 days from the dismissal. */
export function snoozeStarPrompt(now = Date.now()): void {
  const state = readStarPromptState()
  writeStarPromptState({ ...state, snoozeUntil: now + STAR_PROMPT_SNOOZE_MS })
}

/** The primary GitHub Star link was used: stop automatic prompts for good. */
export function markStarPromptStarred(): void {
  const state = readStarPromptState()
  writeStarPromptState({ ...state, starred: true, snoozeUntil: undefined })
}

/** “不再提示”: stop automatic prompts for good. */
export function dismissStarPrompt(): void {
  const state = readStarPromptState()
  writeStarPromptState({ ...state, dismissed: true, snoozeUntil: undefined })
}

/** Test seam: allow another prompt within the same page load. */
export function resetStarPromptForTests(): void {
  shownInPage = false
}
