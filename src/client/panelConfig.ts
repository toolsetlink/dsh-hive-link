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

/**
 * Read the native Config.sidebarPanel opt-in from configForms' reactive scope.
 * The value can be wrapped in a Volatile cell on older hosts. Missing config
 * means the sidebar entry is on, which is the plugin's documented default.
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

export function sidebarPanelEnabled(value: unknown): boolean {
  const current = unwrap(value)
  if (current === null || typeof current !== 'object' || Array.isArray(current)) return true
  return unwrap((current as { sidebarPanel?: unknown }).sidebarPanel) !== false
}

/** Read the native Config.sidebarIcon choice, falling back to the colorful bee. */
export function sidebarIconOf(value: unknown): HiveSidebarIcon {
  const current = unwrap(value)
  if (current === null || typeof current !== 'object' || Array.isArray(current)) return 'garden'
  const icon = unwrap((current as { sidebarIcon?: unknown }).sidebarIcon)
  return typeof icon === 'string' && (HIVE_SIDEBAR_ICONS as readonly string[]).includes(icon)
    ? icon as HiveSidebarIcon
    : 'garden'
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
