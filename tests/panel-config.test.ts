import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Config } from '../src/host/config'
import {
  DEFAULT_SETTINGS,
  HIVE_SIDEBAR_ICONS,
  MIGRATED_KEY,
  attachHiveConfig,
  getHiveSettings,
  getMigrationReport,
  getSidebarIcon,
  hiveConfigAttached,
  resetHiveConfigForTests,
  rememberSidebarIcon,
  setHiveSetting,
  settingsOf,
  sidebarIconOf,
  sidebarPanelEnabled,
  subscribeHiveSettings,
  subscribeSidebarIcon,
} from '../src/client/config'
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

let storage: Storage

beforeEach(() => {
  resetHiveConfigForTests()
  storage = memoryStorage()
  vi.stubGlobal('localStorage', storage)
})

afterEach(() => {
  resetHiveConfigForTests()
  vi.unstubAllGlobals()
})

describe('Hive native configuration schema', () => {
  it('declares five volatile fields with the documented defaults', () => {
    // D11: the theme is not part of DSH configuration, so it has no schema field.
    expect(Object.keys(Config.dict ?? {})).toEqual(['sidebarPanel', 'sidebarIcon', 'sound', 'volume', 'replaySpeed'])
    const dict = Config.dict as Record<string, { type?: string; meta?: { default?: unknown; volatile?: boolean; description?: string } }>
    expect(dict.sidebarPanel?.meta).toMatchObject({ default: true, volatile: true })
    expect(dict.sidebarIcon?.meta).toMatchObject({ default: 'garden', volatile: true })
    expect(dict.sound?.meta).toMatchObject({ default: false, volatile: true })
    expect(dict.volume?.meta).toMatchObject({ default: 0.6, volatile: true })
    expect(dict.replaySpeed?.meta).toMatchObject({ default: 1, volatile: true })
    expect(dict.volume?.meta?.description).toContain('0 to 1')
    const resolved = Config({}) as unknown as Record<string, { get(): unknown }>
    expect(resolved.sound?.get()).toBe(false)
    expect(resolved.volume?.get()).toBe(0.6)
    // The guide state is local-only: it must never appear in the schema.
    expect(dict.guideDone).toBeUndefined()
    // Older hosts render these descriptions in DSH's own form, so they must be
    // language-neutral English: no CJK anywhere in the schema copy.
    for (const [key, field] of Object.entries(dict)) {
      expect(`${key}:${field?.meta?.description ?? ''}`).not.toMatch(/[\u4e00-\u9fff]/)
    }
  })
})

describe('Config snapshot parsing', () => {
  it('reads plain, volatile, missing and explicit values', () => {
    expect(settingsOf(undefined)).toEqual(DEFAULT_SETTINGS)
    expect(settingsOf({})).toEqual(DEFAULT_SETTINGS)
    expect(settingsOf({ sidebarPanel: false, sidebarIcon: 'mono', sound: true, volume: 0.3, replaySpeed: 4 }))
      .toEqual({ sidebarPanel: false, sidebarIcon: 'mono', sound: true, volume: 0.3, replaySpeed: 4 })
    expect(settingsOf({
      sidebarPanel: { get: () => false },
      volume: { get: () => ({ get: () => 0.25 }) },
      sound: { get: () => true },
    })).toMatchObject({ sidebarPanel: false, volume: 0.25, sound: true })
  })

  it('clamps out-of-range volumes and falls back for junk values', () => {
    expect(settingsOf({ volume: 2 }).volume).toBe(1)
    expect(settingsOf({ volume: -1 }).volume).toBe(0.6)
    expect(settingsOf({ volume: 'loud' }).volume).toBe(0.6)
    expect(settingsOf({ volume: Number.NaN }).volume).toBe(0.6)
    expect(settingsOf({ sidebarIcon: 'rainbow' }).sidebarIcon).toBe('garden')
    expect(settingsOf({ replaySpeed: 7 }).replaySpeed).toBe(7)
  })

  it('keeps the sidebar helpers working for older call sites', () => {
    expect(HIVE_SIDEBAR_ICONS).toEqual(['garden', 'honeycomb', 'mono'])
    expect(sidebarPanelEnabled(undefined)).toBe(true)
    expect(sidebarPanelEnabled({ sidebarPanel: { get: () => false } })).toBe(false)
    expect(sidebarIconOf({ sidebarIcon: { get: () => 'honeycomb' } })).toBe('honeycomb')
    expect(sidebarIconOf({ sidebarIcon: 'rainbow' })).toBe('garden')
  })

  it('notifies nav glyphs when the remembered icon changes', () => {
    const seen: string[] = []
    const off = subscribeSidebarIcon(() => seen.push(getSidebarIcon()))
    rememberSidebarIcon('honeycomb')
    rememberSidebarIcon('honeycomb')
    expect(seen).toEqual(['honeycomb'])
    off()
    rememberSidebarIcon('garden')
    expect(seen).toEqual(['honeycomb'])
  })
})

describe('Config bridge and migration', () => {
  function scope(value: unknown, writable = true) {
    const writes: Array<[string, unknown]> = []
    return {
      writes,
      getSnapshot: () => ({ value }),
      subscribe: () => () => {},
      ...(writable ? { set: (key: string, next: unknown) => { writes.push([key, next]); return Promise.resolve(true) } } : {}),
    }
  }

  it('publishes the served settings and follows writes', async () => {
    const served = scope({ sidebarPanel: true, sound: true, volume: 0.4, replaySpeed: 2 })
    attachHiveConfig(served)
    expect(hiveConfigAttached()).toBe(true)
    expect(getHiveSettings()).toMatchObject({ sound: true, volume: 0.4, replaySpeed: 2 })
    const seen: number[] = []
    subscribeHiveSettings(() => seen.push(getHiveSettings().volume))
    expect(await setHiveSetting('volume', 0.8)).toBe(true)
    expect(served.writes).toEqual([['volume', 0.8]])
    expect(seen).toEqual([0.8])
    resetHiveConfigForTests()
    expect(getHiveSettings()).toEqual(DEFAULT_SETTINGS)
    expect(hiveConfigAttached()).toBe(false)
  })

  it('reports a read-only host instead of pretending the write worked', async () => {
    attachHiveConfig(scope({}, false))
    expect(await setHiveSetting('sound', true)).toBe(false)
    expect(getHiveSettings().sound).toBe(false)
  })

  it('migrates explicit 0.6.x local values once, and only over default DSH values', async () => {
    storage.setItem('dsh-hive.sound', 'on')
    storage.setItem('dsh-hive.volume', '0.25')
    storage.setItem('dsh-hive.replaySpeed', '4')
    const served = scope({ volume: 0.9 })
    attachHiveConfig(served)
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(served.writes).toEqual([['sound', true], ['replaySpeed', 4]])
    expect(storage.getItem(MIGRATED_KEY)).toBe(HIVE_VERSION)
    expect(getMigrationReport()?.state).toBe('ok')
    expect(getMigrationReport()?.migrated).toEqual(['sound', 'replaySpeed'])
    // The second attach must not migrate again.
    const again = scope({})
    attachHiveConfig(again)
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(again.writes).toEqual([])
  })

  it('keeps local values when the host refuses the migrated write', async () => {
    storage.setItem('dsh-hive.sound', 'on')
    attachHiveConfig(scope({}, false))
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(getMigrationReport()).toMatchObject({ state: 'failed', failed: ['sound'] })
    expect(storage.getItem(MIGRATED_KEY)).toBeNull()
    // The local value stays effective for this session, so sound still follows
    // the user's 0.6.x choice instead of snapping back to the default.
    expect(getHiveSettings().sound).toBe(true)
  })
})
