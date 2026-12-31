import { readLocal, writeLocal } from './utils'
import { HIVE_VERSION } from './version'

export const GUIDE_KEY = 'dsh-hive.guide'
export const PULSE_KEY = 'dsh-hive.pulse'
export const SCENE_LABELS_KEY = 'dsh-hive.sceneLabels'

export const GUIDE_STEPS = 3

export type GuideEnd = 'done' | 'skipped'
export type GuideVariant = 'new' | 'upgrade'
export type SceneLabels = 'auto' | 'on' | 'off'

export interface GuideRecord {
  version: string
  state: GuideEnd
  at: number
}

export function readGuide(): GuideRecord | null {
  const raw = readLocal(GUIDE_KEY)
  if (raw === null || raw.trim() === '') return null
  try {
    const parsed = JSON.parse(raw) as { version?: unknown; state?: unknown; at?: unknown }
    if (parsed === null || typeof parsed !== 'object') return null
    const state = parsed.state === 'done' || parsed.state === 'skipped' ? parsed.state : undefined
    if (state === undefined || typeof parsed.version !== 'string') return null
    return { version: parsed.version, state, at: typeof parsed.at === 'number' ? parsed.at : 0 }
  } catch {
    return null
  }
}

/** Has this browser already seen (or skipped) the guide for this version? */
export function guideSeen(): boolean {
  return readGuide()?.version === HIVE_VERSION
}

/**
 * New install vs. upgrade. Any `dsh-hive.*` key left by 0.6.x means the user
 * has used Hive before, which is the only input to the rename note.
 */
export function guideVariant(): GuideVariant {
  try {
    if (typeof localStorage === 'undefined') return 'new'
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (key !== null && key.startsWith('dsh-hive.') && key !== GUIDE_KEY) return 'upgrade'
    }
  } catch {
    /* storage can be unavailable; treat it as a fresh install */
  }
  return 'new'
}

export function markGuide(state: GuideEnd, now = Date.now()): void {
  writeLocal(GUIDE_KEY, JSON.stringify({ version: HIVE_VERSION, state, at: now }))
}

// The garden tab and the right sidebar can both mount; only one may guide.
let claimedInPage = false

export function claimGuideInPage(): boolean {
  if (claimedInPage) return false
  claimedInPage = true
  return true
}

export function releaseGuideClaim(): void {
  claimedInPage = false
}

/** The five-second first-paint pulse runs once per page, not per mount. */
export function claimFirstPulse(): boolean {
  try {
    if (typeof sessionStorage === 'undefined') return false
    if (sessionStorage.getItem(PULSE_KEY) !== null) return false
    sessionStorage.setItem(PULSE_KEY, HIVE_VERSION)
    return true
  } catch {
    return false
  }
}

export function getSceneLabels(): SceneLabels {
  const raw = readLocal(SCENE_LABELS_KEY)
  return raw === 'on' || raw === 'off' ? raw : 'auto'
}

export function setSceneLabels(next: SceneLabels): void {
  writeLocal(SCENE_LABELS_KEY, next)
  for (const listener of [...labelListeners]) listener()
}

const labelListeners = new Set<() => void>()

export function subscribeSceneLabels(listener: () => void): () => void {
  labelListeners.add(listener)
  return () => { labelListeners.delete(listener) }
}

/** Test seam: forget the page claim without touching persisted state. */
export function resetGuideForTests(): void {
  claimedInPage = false
  labelListeners.clear()
}
