import { readLocal, writeLocal } from './utils'
import { HIVE_VERSION } from './version'

export const PULSE_KEY = 'dsh-hive.pulse'
export const SCENE_LABELS_KEY = 'dsh-hive.sceneLabels'
export const SETTINGS_SEEN_KEY = 'dsh-hive.settingsSeen'

/**
 * Whether the 3D garden draws member labels: `auto` lets the scene decide by
 * zoom and crowding, `on`/`off` pin them. Stored per browser because it is a
 * view preference, not a DSH setting.
 */
export type SceneLabels = 'auto' | 'on' | 'off'

const labelListeners = new Set<() => void>()

export function getSceneLabels(): SceneLabels {
  const raw = readLocal(SCENE_LABELS_KEY)
  return raw === 'on' || raw === 'off' ? raw : 'auto'
}

export function setSceneLabels(next: SceneLabels): void {
  writeLocal(SCENE_LABELS_KEY, next)
  for (const listener of [...labelListeners]) listener()
}

export function subscribeSceneLabels(listener: () => void): () => void {
  labelListeners.add(listener)
  return () => { labelListeners.delete(listener) }
}

/**
 * The five-second first-paint pulse runs once per page, not per mount. It is a
 * scene cue, not onboarding, so it survives the removal of the guide.
 */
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

/**
 * Has this browser opened the settings card? The Star invitation waits for
 * that, which replaced the old "guide finished" gate in 0.7.1.
 */
export function settingsSeen(): boolean {
  return readLocal(SETTINGS_SEEN_KEY) !== null
}

export function markSettingsSeen(): void {
  if (settingsSeen()) return
  writeLocal(SETTINGS_SEEN_KEY, HIVE_VERSION)
}

/** Test seam: drop listeners without touching persisted state. */
export function resetGuideForTests(): void {
  labelListeners.clear()
}
