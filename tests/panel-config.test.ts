import { describe, expect, it } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Config } from '../src/host/config'
import { ConfigCard } from '../src/client/components/ConfigCard'
import { DICT_ZH } from '../src/client/i18n'
import {
  HIVE_SIDEBAR_ICONS,
  getSidebarIcon,
  rememberSidebarIcon,
  sidebarIconOf,
  sidebarPanelEnabled,
  subscribeSidebarIcon,
} from '../src/client/panelConfig'

const t = (key: string) => DICT_ZH[key] ?? key

describe('Hive native sidebar configuration', () => {
  it('declares a volatile sidebar switch (default on) and an icon style (default garden)', () => {
    expect(Object.keys(Config.dict ?? {})).toEqual(['sidebarPanel', 'sidebarIcon'])
    const field = Config.dict?.sidebarPanel as { type?: string; meta?: { default?: unknown; volatile?: boolean; description?: string } }
    expect(field.type).toBe('boolean')
    expect(field.meta?.default).toBe(true)
    expect(field.meta?.volatile).toBe(true)
    expect(field.meta?.description).toContain('左侧边栏')
    const iconField = Config.dict?.sidebarIcon as { meta?: { default?: unknown; volatile?: boolean; description?: string } }
    expect(iconField.meta?.default).toBe('garden')
    expect(iconField.meta?.volatile).toBe(true)
    expect(iconField.meta?.description).toContain('图标样式')
    const resolved = Config({}) as unknown as { sidebarPanel: { get(): boolean }; sidebarIcon: { get(): string } }
    expect(resolved.sidebarPanel.get()).toBe(true)
    expect(resolved.sidebarIcon.get()).toBe('garden')
    const hidden = Config({ sidebarPanel: false }) as unknown as { sidebarPanel: { get(): boolean } }
    expect(hidden.sidebarPanel.get()).toBe(false)
    const comb = Config({ sidebarIcon: 'honeycomb' }) as unknown as { sidebarIcon: { get(): string } }
    expect(comb.sidebarIcon.get()).toBe('honeycomb')
  })

  it('reads plain, volatile, missing, and explicit-off client config', () => {
    expect(sidebarPanelEnabled(undefined)).toBe(true)
    expect(sidebarPanelEnabled({})).toBe(true)
    expect(sidebarPanelEnabled({ sidebarPanel: true })).toBe(true)
    expect(sidebarPanelEnabled({ sidebarPanel: false })).toBe(false)
    expect(sidebarPanelEnabled({ sidebarPanel: { get: () => false } })).toBe(false)
    expect(sidebarPanelEnabled({ sidebarPanel: { get: () => ({ get: () => true }) } })).toBe(true)
  })

  it('reads the icon style and falls back to garden for absent or invalid values', () => {
    expect(HIVE_SIDEBAR_ICONS).toEqual(['garden', 'honeycomb', 'mono'])
    expect(sidebarIconOf(undefined)).toBe('garden')
    expect(sidebarIconOf({})).toBe('garden')
    expect(sidebarIconOf({ sidebarIcon: 'mono' })).toBe('mono')
    expect(sidebarIconOf({ sidebarIcon: { get: () => 'honeycomb' } })).toBe('honeycomb')
    expect(sidebarIconOf({ sidebarIcon: 'rainbow' })).toBe('garden')
  })

  it('notifies nav glyphs when the remembered icon changes', () => {
    const seen: string[] = []
    const off = subscribeSidebarIcon(() => seen.push(getSidebarIcon()))
    rememberSidebarIcon('honeycomb')
    rememberSidebarIcon('honeycomb')
    expect(getSidebarIcon()).toBe('honeycomb')
    expect(seen).toEqual(['honeycomb'])
    off()
    rememberSidebarIcon('garden')
    expect(getSidebarIcon()).toBe('garden')
    expect(seen).toEqual(['honeycomb'])
  })
})

describe('Hive native config card', () => {
  const scope = (sidebarPanel: boolean, sidebarIcon = 'garden') => ({
    getSnapshot: () => ({ value: { sidebarPanel, sidebarIcon } }),
    subscribe: () => () => {},
    set: async () => {},
  })

  it('renders the sidebar switch, default-on badge, and three icon style choices', () => {
    const on = renderToStaticMarkup(h(ConfigCard, { t, scope: scope(true) }))
    expect(on).toContain('在左侧边栏显示蜂群总览')
    expect(on).toContain('默认开启')
    expect(on).toContain('role="switch" aria-checked="true"')
    expect(on).toContain('hv-cfg-switch is-on')
    expect(on).toContain('图标样式')
    expect(on).toContain('彩蜂')
    expect(on).toContain('蜜脾')
    expect(on).toContain('单色')
    expect(on.match(/role="radio"/g)).toHaveLength(3)
    expect(on.match(/aria-checked="true"/g)).toHaveLength(2)
    expect(on).toContain('修改会立即生效')

    const off = renderToStaticMarkup(h(ConfigCard, { t, scope: scope(false) }))
    expect(off).toContain('role="switch" aria-checked="false"')
    expect(off).not.toContain('hv-cfg-switch is-on')
    expect(on).toContain('hv-cfg-mark')
    expect(on).toContain('hv-cfg-iconoptions')
  })
})
