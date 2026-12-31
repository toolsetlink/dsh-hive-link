import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  GUIDE_KEY,
  PULSE_KEY,
  SCENE_LABELS_KEY,
  claimFirstPulse,
  claimGuideInPage,
  getSceneLabels,
  guideSeen,
  guideVariant,
  markGuide,
  readGuide,
  releaseGuideClaim,
  resetGuideForTests,
  setSceneLabels,
  subscribeSceneLabels,
} from '../src/client/guide'
import { HIVE_VERSION } from '../src/client/version'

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

let local: Storage
let session: Storage

beforeEach(() => {
  resetGuideForTests()
  local = memoryStorage()
  session = memoryStorage()
  vi.stubGlobal('localStorage', local)
  vi.stubGlobal('sessionStorage', session)
})

afterEach(() => {
  resetGuideForTests()
  vi.unstubAllGlobals()
})

describe('Guide state machine', () => {
  it('is pending until a terminal state is written for this version', () => {
    expect(guideSeen()).toBe(false)
    markGuide('skipped', 1_800_000_000_000)
    expect(guideSeen()).toBe(true)
    expect(readGuide()).toEqual({ version: HIVE_VERSION, state: 'skipped', at: 1_800_000_000_000 })
  })

  it('treats a record from an older version, or junk, as unseen', () => {
    local.setItem(GUIDE_KEY, JSON.stringify({ version: '0.6.3', state: 'done', at: 1 }))
    expect(guideSeen()).toBe(false)
    for (const raw of ['{broken', 'null', '[]', JSON.stringify({ version: '0.7.0', state: 'later' })]) {
      local.setItem(GUIDE_KEY, raw)
      expect(readGuide()).toBeNull()
      expect(guideSeen()).toBe(false)
    }
  })

  it('detects a fresh install versus an upgrade from leftover dsh-hive keys', () => {
    expect(guideVariant()).toBe('new')
    local.setItem('dsh-hive.sound', 'on')
    expect(guideVariant()).toBe('upgrade')
    local.clear()
    markGuide('done')
    expect(guideVariant()).toBe('new')
  })

  it('lets only one mounted garden claim the page-level guide', () => {
    expect(claimGuideInPage()).toBe(true)
    expect(claimGuideInPage()).toBe(false)
    releaseGuideClaim()
    expect(claimGuideInPage()).toBe(true)
  })

  it('runs the first-paint pulse once per page', () => {
    expect(claimFirstPulse()).toBe(true)
    expect(claimFirstPulse()).toBe(false)
    expect(session.getItem(PULSE_KEY)).toBe(HIVE_VERSION)
  })
})

describe('Scene label preference', () => {
  it('defaults to auto and persists an explicit choice', () => {
    expect(getSceneLabels()).toBe('auto')
    expect(local.getItem(SCENE_LABELS_KEY)).toBeNull()
    setSceneLabels('on')
    expect(getSceneLabels()).toBe('on')
    setSceneLabels('off')
    expect(getSceneLabels()).toBe('off')
    local.setItem(SCENE_LABELS_KEY, 'sometimes')
    expect(getSceneLabels()).toBe('auto')
  })

  it('notifies the scene when the preference changes', () => {
    const seen: string[] = []
    const off = subscribeSceneLabels(() => seen.push(getSceneLabels()))
    setSceneLabels('on')
    setSceneLabels('off')
    off()
    setSceneLabels('auto')
    expect(seen).toEqual(['on', 'off'])
  })
})
