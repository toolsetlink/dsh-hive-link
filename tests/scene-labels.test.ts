import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SCENE_LABELS_KEY, getSceneLabels, resetGuideForTests, setSceneLabels, subscribeSceneLabels } from '../src/client/guide'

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

beforeEach(() => {
  resetGuideForTests()
  local = memoryStorage()
  vi.stubGlobal('localStorage', local)
})

afterEach(() => {
  resetGuideForTests()
  vi.unstubAllGlobals()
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
