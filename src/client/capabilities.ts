import { sessionRemoteOf } from './sessionRemote'
import { HIVE_VERSION } from './version'

export type CapabilitySource = 'service' | 'inject' | 'fallback'

export interface Probed<T> {
  name: string
  value: T
  source: CapabilitySource
  degraded: boolean
}

/**
 * Read one optional capability without letting a missing service break the
 * caller. The result says where the value came from, so a fallback stays
 * visible instead of silently looking like a working feature.
 */
export function probe<T>(name: string, read: () => T | undefined | null, fallback: T): Probed<T> {
  try {
    const value = read()
    if (value !== undefined && value !== null) return { name, value, source: 'service', degraded: false }
  } catch {
    // Some hosts throw from a service getter instead of returning undefined.
  }
  return { name, value: fallback, source: 'fallback', degraded: true }
}

/**
 * The optional DSH services Hive reads at runtime. Only `slots` and `locale`
 * are hard seams; every other row degrades to a fallback path.
 */
export const CAPABILITY_IDS = [
  'slots',
  'locale',
  'sidebarRightTabs',
  'configForms',
  'remote.session',
  'pluginNavigation',
  'uiWorkspace',
  'layout',
] as const

export type CapabilityId = (typeof CAPABILITY_IDS)[number]

export interface CapabilityState {
  id: CapabilityId
  enabled: boolean
  degraded: boolean
}

type ClientLike = { get(name: string): unknown }

function serviceOf(client: ClientLike | undefined, name: string): unknown {
  try {
    return client?.get(name)
  } catch {
    return undefined
  }
}

function callableOf(target: unknown, key: string): boolean {
  return typeof (target as Record<string, unknown> | null | undefined)?.[key] === 'function'
}

const READERS: Record<CapabilityId, (client?: ClientLike) => boolean> = {
  slots: client => callableOf(serviceOf(client, 'slots'), 'register') && callableOf(serviceOf(client, 'slots'), 'inject'),
  locale: client => callableOf(serviceOf(client, 'locale'), 'bind'),
  sidebarRightTabs: client => callableOf(serviceOf(client, 'sidebarRightTabs'), 'register'),
  configForms: client => callableOf(serviceOf(client, 'configForms'), 'whileServed') || callableOf(serviceOf(client, 'configForms'), 'get'),
  'remote.session': client => sessionRemoteOf(client) !== undefined,
  pluginNavigation: client => callableOf(serviceOf(client, 'pluginNavigation'), 'openBundle'),
  uiWorkspace: client => callableOf(serviceOf(client, 'uiWorkspace'), 'openSession'),
  layout: client => callableOf(serviceOf(client, 'layout'), 'selectPanel'),
}

/** Snapshot of every optional capability, used by the settings diagnostics. */
export function inspectCapabilities(client?: ClientLike): CapabilityState[] {
  return CAPABILITY_IDS.map(id => {
    const enabled = READERS[id](client)
    return { id, enabled, degraded: !enabled }
  })
}

/** `?hive-debug` on the page URL turns on the one-shot console inventory. */
export function debugEnabled(): boolean {
  try {
    return typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('hive-debug')
  } catch {
    return false
  }
}

let logged = false

/**
 * Print the capability inventory once. It only runs for `?hive-debug` or when
 * the settings diagnostics section is opened, so production stays quiet.
 */
export function logCapabilities(client?: ClientLike, force = false): void {
  if (logged || (!force && !debugEnabled())) return
  logged = true
  try {
    const capabilities = inspectCapabilities(client)
    console.info('[dsh-hive-link] capabilities', {
      version: HIVE_VERSION,
      enabled: capabilities.filter(capability => capability.enabled).map(capability => capability.id),
      missing: capabilities.filter(capability => !capability.enabled).map(capability => capability.id),
    })
  } catch {
    // Diagnostics never block the interface.
  }
}

export interface BundleSize {
  bytes: number
  name: string
}

/**
 * The client bundle is served by DSH, so browser resource timing is the only
 * honest size reading available at runtime. Returns undefined when the host
 * inlines the module and no entry can be matched.
 */
export function bundleSizeOf(): BundleSize | undefined {
  try {
    if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') return undefined
    let best: BundleSize | undefined
    for (const entry of performance.getEntriesByType('resource') as PerformanceResourceTiming[]) {
      if (!/client\.js(\?|$)/.test(entry.name)) continue
      const bytes = entry.encodedBodySize || entry.transferSize || entry.decodedBodySize
      if (bytes > 0 && (best === undefined || bytes > best.bytes)) best = { bytes, name: entry.name }
    }
    return best
  } catch {
    return undefined
  }
}
