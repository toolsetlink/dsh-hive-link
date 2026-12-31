import { beforeEach, describe, expect, it } from 'vitest'
import {
  SIDEBAR_BLOCKS,
  SIDEBAR_STATE_KEY,
  isSidebarCollapsed,
  readSidebarCollapsed,
  resetSidebarStateForTests,
  toggleSidebarBlock,
} from '../src/client/sidebar'

const store = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value) },
    removeItem: (key: string) => { store.delete(key) },
    clear: () => store.clear(),
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() { return store.size },
  },
})

beforeEach(() => {
  store.clear()
  resetSidebarStateForTests()
})

describe('Sidebar collapse state (J)', () => {
  it('starts with all four heavy blocks collapsed', () => {
    expect(readSidebarCollapsed()).toEqual([...SIDEBAR_BLOCKS])
    for (const block of SIDEBAR_BLOCKS) expect(isSidebarCollapsed(block)).toBe(true)
  })

  it('remembers one block at a time in localStorage', () => {
    expect(toggleSidebarBlock('tasks')).toBe(true)
    expect(isSidebarCollapsed('tasks')).toBe(false)
    expect(JSON.parse(store.get(SIDEBAR_STATE_KEY) ?? '[]')).toEqual(['comb', 'report', 'feed'])
    resetSidebarStateForTests()
    // A new page load reads the stored choice back.
    expect(isSidebarCollapsed('tasks')).toBe(false)
    expect(isSidebarCollapsed('comb')).toBe(true)
  })

  it('collapses again on the second toggle', () => {
    toggleSidebarBlock('feed')
    expect(toggleSidebarBlock('feed')).toBe(false)
    expect(isSidebarCollapsed('feed')).toBe(true)
  })

  it('ignores unknown ids and broken JSON', () => {
    store.set(SIDEBAR_STATE_KEY, JSON.stringify(['tasks', 'nope']))
    resetSidebarStateForTests()
    expect(readSidebarCollapsed()).toEqual(['tasks'])
    store.set(SIDEBAR_STATE_KEY, '{')
    resetSidebarStateForTests()
    expect(readSidebarCollapsed()).toEqual([...SIDEBAR_BLOCKS])
  })
})
