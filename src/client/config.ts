import { clampNum, asRecord, numOf, textOf } from '../shared/value'
import { HIVE_VERSION } from './version'
import { CURRENT_THEME_ID, themeOf, type HiveThemeMeta } from './themes'
import { readLocal, writeLocal } from './utils'

export interface ConfigScope {
  getSnapshot(): { value?: unknown } | undefined
  subscribe?(listener: () => void): (() => void) | void
  set?(key: string, value: unknown): unknown
}

export interface ConfigForms {
  whileServed?(namespaces: readonly string[], register: (served: Set<string>) => (() => void) | void): (() => void) | void
  get?(namespace: string): ConfigScope | undefined
}

export const HIVE_SIDEBAR_ICONS = ['garden', 'honeycomb', 'mono'] as const
export type HiveSidebarIcon = typeof HIVE_SIDEBAR_ICONS[number]

/** Volatile keys the settings card can write. Order is the card's reset order. */
export const HIVE_SETTING_KEYS = ['sidebarPanel', 'sidebarIcon', 'sound', 'volume', 'replaySpeed', 'theme'] as const
export type HiveSettingKey = typeof HIVE_SETTING_KEYS[number]

export const DEFAULT_VOLUME = 0.6
export const DEFAULT_REPLAY_SPEED = 1
export const DEFAULT_SOUND = false

export interface HiveSettings {
  sidebarPanel: boolean
  sidebarIcon: HiveSidebarIcon
  sound: boolean
  volume: number
  replaySpeed: number
  theme: string
}

/** Documented defaults; also the comparison base for the one-time migration. */
export const DEFAULT_SETTINGS: HiveSettings = {
  sidebarPanel: true,
  sidebarIcon: 'garden',
  sound: DEFAULT_SOUND,
  volume: DEFAULT_VOLUME,
  replaySpeed: DEFAULT_REPLAY_SPEED,
  theme: CURRENT_THEME_ID,
}

/**
 * Read a value that may be wrapped in a Volatile cell. Older hosts hand the
 * config form a plain object, newer ones wrap each field; both shapes appear.
 */
function unwrap(value: unknown): unknown {
  let current = value
  for (let depth = 0; depth < 4; depth += 1) {
    if (current === null || typeof current !== 'object' || !('get' in current)) break
    const getter = (current as { get?: unknown }).get
    if (typeof getter !== 'function') break
    current = getter.call(current)
  }
  return current
}

function fieldOf(record: Record<string, unknown> | null, key: string): unknown {
  return record === null ? undefined : unwrap(record[key])
}

/** Normalise any config snapshot into the documented settings shape. */
export function settingsOf(value: unknown): HiveSettings {
  const record = asRecord(unwrap(value))
  const icon = fieldOf(record, 'sidebarIcon')
  const theme = textOf(fieldOf(record, 'theme'))
  return {
    sidebarPanel: fieldOf(record, 'sidebarPanel') !== false,
    sidebarIcon: typeof icon === 'string' && (HIVE_SIDEBAR_ICONS as readonly string[]).includes(icon)
      ? icon as HiveSidebarIcon
      : 'garden',
    sound: fieldOf(record, 'sound') === true,
    volume: clampNum(fieldOf(record, 'volume'), 0, 1, DEFAULT_VOLUME),
    replaySpeed: numOf(fieldOf(record, 'replaySpeed')) ?? DEFAULT_REPLAY_SPEED,
    theme: theme !== undefined && themeOf(theme) !== undefined ? theme : CURRENT_THEME_ID,
  }
}

export function sidebarPanelEnabled(value: unknown): boolean {
  return settingsOf(value).sidebarPanel
}

export function sidebarIconOf(value: unknown): HiveSidebarIcon {
  return settingsOf(value).sidebarIcon
}

let currentSidebarIcon: HiveSidebarIcon = 'garden'
const iconListeners = new Set<() => void>()

export function getSidebarIcon(): HiveSidebarIcon {
  return currentSidebarIcon
}

export function subscribeSidebarIcon(listener: () => void): () => void {
  iconListeners.add(listener)
  return () => { iconListeners.delete(listener) }
}

/** Publish the accepted config choice to every nav glyph in the current page. */
export function rememberSidebarIcon(icon: HiveSidebarIcon): void {
  if (icon === currentSidebarIcon) return
  currentSidebarIcon = icon
  for (const listener of [...iconListeners]) listener()
}

/* ------------------------------------------------------------------ *
 * Live bridge between the DSH config scope and the client singletons
 * ------------------------------------------------------------------ */

export const MIGRATED_KEY = 'dsh-hive.migrated'
export const LEGACY_SOUND_KEY = 'dsh-hive.sound'
export const LEGACY_VOLUME_KEY = 'dsh-hive.volume'
export const LEGACY_REPLAY_SPEED_KEY = 'dsh-hive.replaySpeed'

export type MigrationState = 'none' | 'ok' | 'partial' | 'failed' | 'reset'

export interface MigrationReport {
  state: MigrationState
  /** Keys written into the DSH config. */
  migrated: HiveSettingKey[]
  /** Keys the host refused to write; the local value still applies. */
  failed: HiveSettingKey[]
}

let scope: ConfigScope | undefined
let settings: HiveSettings = { ...DEFAULT_SETTINGS }
let report: MigrationReport | null = null
let offScope: (() => void) | undefined
let migrating = false
const settingsListeners = new Set<() => void>()

export function getHiveSettings(): HiveSettings {
  return settings
}

export function subscribeHiveSettings(listener: () => void): () => void {
  settingsListeners.add(listener)
  return () => { settingsListeners.delete(listener) }
}

/** True once a DSH config scope has been served; false means local-only. */
export function hiveConfigAttached(): boolean {
  return scope !== undefined
}

export function hiveConfigWritable(): boolean {
  return typeof scope?.set === 'function'
}

export function getMigrationReport(): MigrationReport | null {
  return report
}

function publish(next: HiveSettings): void {
  rememberSidebarIcon(next.sidebarIcon)
  if (next.sidebarPanel === settings.sidebarPanel && next.sidebarIcon === settings.sidebarIcon &&
    next.sound === settings.sound && next.volume === settings.volume &&
    next.replaySpeed === settings.replaySpeed && next.theme === settings.theme) return
  settings = next
  for (const listener of [...settingsListeners]) listener()
}

/**
 * Read what the previous version left in this browser. Only explicit values
 * count: an unreadable entry is reported as a reset instead of being migrated.
 */
function legacyValues(): { values: Partial<HiveSettings>; reset: HiveSettingKey[] } {
  const values: Partial<HiveSettings> = {}
  const reset: HiveSettingKey[] = []
  const sound = readLocal(LEGACY_SOUND_KEY)
  if (sound === 'on') values.sound = true
  else if (sound === 'off') values.sound = false
  else if (sound !== null && sound !== '') reset.push('sound')
  const volume = readLocal(LEGACY_VOLUME_KEY)
  if (volume !== null && volume.trim() !== '') {
    const parsed = Number(volume)
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) values.volume = parsed
    else reset.push('volume')
  }
  const speed = readLocal(LEGACY_REPLAY_SPEED_KEY)
  if (speed !== null && speed.trim() !== '') {
    const parsed = Number(speed)
    if ([0.5, 1, 2, 4, 8, 16].includes(parsed)) values.replaySpeed = parsed
    else reset.push('replaySpeed')
  }
  return { values, reset }
}

async function write(key: HiveSettingKey, value: unknown): Promise<boolean> {
  if (typeof scope?.set !== 'function') return false
  try {
    const pending = scope.set(key, value)
    if (pending !== null && typeof pending === 'object' && 'then' in pending) {
      const settled = await (pending as Promise<unknown>)
      if (settled === false) return false
    }
    return true
  } catch {
    return false
  }
}

/**
 * One-time 0.6.x → 0.7.0 migration. A key is only written when the DSH value is
 * still the default, so a value the user already set in DSH always wins.
 */
async function migrate(legacy = legacyValues()): Promise<void> {
  if (migrating || scope === undefined) return
  migrating = true
  try {
    if (readLocal(MIGRATED_KEY) === HIVE_VERSION) return
    const { values, reset } = legacy
    const keys = Object.keys(values) as HiveSettingKey[]
    if (keys.length === 0) {
      if (reset.length > 0) report = { state: 'reset', migrated: [], failed: [] }
      return
    }
    if (!hiveConfigWritable()) {
      report = { state: 'failed', migrated: [], failed: keys }
      // The host cannot persist, so this session keeps the old local values.
      publish({ ...settings, ...values })
      return
    }
    const migrated: HiveSettingKey[] = []
    const failed: HiveSettingKey[] = []
    for (const key of keys) {
      if (settings[key] === DEFAULT_SETTINGS[key]) {
        if (await write(key, values[key])) migrated.push(key)
        else failed.push(key)
      }
    }
    if (failed.length > 0) {
      // Keep the local value effective for this session instead of silently
      // falling back to the default the host still holds.
      const fallback = Object.fromEntries(failed.map(key => [key, values[key]])) as Partial<HiveSettings>
      publish({ ...settings, ...fallback })
    }
    if (migrated.length > 0 && failed.length === 0) writeLocal(MIGRATED_KEY, HIVE_VERSION)
    const state: MigrationState = failed.length === 0 ? 'ok' : migrated.length === 0 ? 'failed' : 'partial'
    report = reset.length > 0 && migrated.length === 0 ? { state: 'reset', migrated, failed } : { state, migrated, failed }
  } finally {
    migrating = false
  }
}

/**
 * Bind (or unbind) the DSH config scope. Called once at plugin start so sound,
 * replay defaults and the theme follow the native config even when the Settings
 * page is never opened.
 */
export function attachHiveConfig(next: ConfigScope | undefined): void {
  try {
    offScope?.()
  } catch {
    /* ignore scope teardown */
  }
  offScope = undefined
  scope = next
  if (next === undefined) {
    publish({ ...DEFAULT_SETTINGS })
    return
  }
  const read = (): HiveSettings => settingsOf(next.getSnapshot?.()?.value)
  // Read the 0.6.x keys before the first publish, so the bridge can never
  // overwrite the migration source with defaults.
  const legacy = legacyValues()
  const sync = (): void => {
    publish(read())
    void migrate(legacy)
  }
  if (typeof next.subscribe === 'function') {
    const off = next.subscribe(sync)
    if (typeof off === 'function') offScope = off
  }
  publish(read())
  void migrate(legacy)
}

/** Write one preference: DSH first, local mirror via `publish`. */
export async function setHiveSetting<K extends HiveSettingKey>(key: K, value: HiveSettings[K]): Promise<boolean> {
  if (scope === undefined) return false
  const ok = await write(key, value)
  if (ok) publish({ ...settings, [key]: value })
  return ok
}

/** Resolve the configured theme, falling back to the built-in one. */
export function hiveTheme(): HiveThemeMeta {
  return themeOf(settings.theme) ?? themeOf(CURRENT_THEME_ID) ?? { id: CURRENT_THEME_ID, nameKey: 'theme.name', taglineKey: 'theme.sunlit.tagline', mark: 'garden' }
}

/** Test seam: drop the bridge and the cached settings. */
export function resetHiveConfigForTests(): void {
  try {
    offScope?.()
  } catch {
    /* ignore */
  }
  offScope = undefined
  scope = undefined
  report = null
  migrating = false
  settings = { ...DEFAULT_SETTINGS }
  currentSidebarIcon = 'garden'
}
