import { readLocal, writeLocal } from './utils'

export const SIDEBAR_STATE_KEY = 'dsh-hive.sidebar'

/**
 * The four heavy blocks of the narrow sidebar. Product J wants them collapsed on
 * a ≤360px pane so the status summary, the latest event and the member entry fit
 * the first screen; every block can be opened again and the choice is remembered
 * per browser. The main garden never uses this state.
 */
export const SIDEBAR_BLOCKS = ['comb', 'tasks', 'report', 'feed'] as const
export type SidebarBlock = typeof SIDEBAR_BLOCKS[number]

const DEFAULT_COLLAPSED: readonly SidebarBlock[] = SIDEBAR_BLOCKS

let collapsed: SidebarBlock[] = DEFAULT_COLLAPSED.slice()
let loaded = false

function normalize(value: unknown): SidebarBlock[] {
  if (!Array.isArray(value)) return DEFAULT_COLLAPSED.slice()
  const next: SidebarBlock[] = []
  for (const block of SIDEBAR_BLOCKS) if (value.includes(block)) next.push(block)
  return next
}

/** Read once per page: a missing key means「全部折叠」, matching the spec default. */
export function readSidebarCollapsed(): SidebarBlock[] {
  if (!loaded) {
    loaded = true
    try {
      const raw = readLocal(SIDEBAR_STATE_KEY)
      collapsed = raw === null || raw.trim() === '' ? DEFAULT_COLLAPSED.slice() : normalize(JSON.parse(raw))
    } catch {
      collapsed = DEFAULT_COLLAPSED.slice()
    }
  }
  return [...collapsed]
}

export function isSidebarCollapsed(block: SidebarBlock): boolean {
  return readSidebarCollapsed().includes(block)
}

export function toggleSidebarBlock(block: SidebarBlock): boolean {
  const current = readSidebarCollapsed()
  const open = current.includes(block)
  collapsed = open ? current.filter(item => item !== block) : [...current, block]
  writeLocal(SIDEBAR_STATE_KEY, JSON.stringify(collapsed))
  return open
}

/** Test seam: forget the memoised value so the next read hits storage again. */
export function resetSidebarStateForTests(): void {
  loaded = false
  collapsed = DEFAULT_COLLAPSED.slice()
}
