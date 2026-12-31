import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ConfigCard } from '../src/client/components/ConfigCard'
import { VersionSection } from '../src/client/components/VersionSection'
import { DICT_ZH } from '../src/client/i18n'
import { HIVE_REPOSITORY_URL, THEME_BUG_URL, THEME_GUIDE_URL, THEME_ISSUES_URL, THEME_PROPOSAL_URL } from '../src/client/themes'
import { HIVE_RELEASES_URL, HIVE_VERSION } from '../src/client/version'
import { attachHiveConfig, resetHiveConfigForTests } from '../src/client/config'
import { resetStarPromptForTests } from '../src/client/starPrompt'

const t = (key: string, params: Record<string, string | number> = {}) =>
  (DICT_ZH[key] ?? key).replace(/\{(\w+)\}/g, (match, name: string) => name in params ? String(params[name]) : match)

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

const scope = (value: Record<string, unknown>, writable = true) => ({
  getSnapshot: () => ({ value }),
  subscribe: () => () => {},
  ...(writable ? { set: async () => true } : {}),
})

beforeEach(() => {
  resetHiveConfigForTests()
  resetStarPromptForTests()
  vi.stubGlobal('localStorage', memoryStorage())
})

afterEach(() => {
  resetHiveConfigForTests()
  vi.unstubAllGlobals()
})

describe('Hive settings card', () => {
  it('renders the single settings surface with every preference', () => {
    const html = renderToStaticMarkup(h(ConfigCard, { t, scope: scope({}) }))
    expect(html).toContain('蜂群设置')
    expect(html).toContain('随 DSH 配置同步')
    expect(html).toContain('在左侧边栏显示蜂群总览')
    expect(html).toContain('默认开启')
    expect(html).toContain('role="switch" aria-checked="true"')
    expect(html.match(/role="radio"/g)).toHaveLength(6)
    expect(html).toContain('彩蜂')
    expect(html).toContain('晴昼蜂园')
    expect(html).toContain('音效')
    expect(html).toContain('id="hv-cfg-volume"')
    expect(html).toContain('回放默认速度')
    expect(html).toContain('关于')
    expect(html).toContain('恢复默认')
    expect(html).toContain('诊断')
    expect(html).toContain('v' + HIVE_VERSION)
    // Theme links stay safe external links.
    for (const url of [THEME_GUIDE_URL, THEME_PROPOSAL_URL, THEME_BUG_URL, THEME_ISSUES_URL, HIVE_REPOSITORY_URL]) {
      expect(html).toContain('href="' + url.replaceAll('&', '&amp;') + '"')
    }
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
  })

  it('shows the live values served by DSH', () => {
    const html = renderToStaticMarkup(h(ConfigCard, {
      t,
      scope: scope({ sidebarPanel: false, sidebarIcon: 'mono', sound: true, volume: 0.35, replaySpeed: 4 }),
    }))
    expect(html).toContain('role="switch" aria-checked="false"')
    expect(html).toContain('aria-checked="true"')
    expect(html).toContain('35%')
    expect(html).toContain('<option value="4" selected="">4×</option>')
    expect(html).toContain('value="0.35"')
  })

  it('marks a read-only host as this-browser-only', () => {
    const html = renderToStaticMarkup(h(ConfigCard, { t, scope: scope({}, false) }))
    expect(html).toContain('仅此浏览器')
    expect(html).not.toContain('随 DSH 配置同步')
    expect(html).toContain('当前环境不能写入 DSH 配置，偏好仅在本浏览器生效')
  })

  it('explains a completed migration once', async () => {
    vi.stubGlobal('localStorage', (() => {
      const storage = memoryStorage()
      storage.setItem('dsh-hive.sound', 'on')
      return storage
    })())
    attachHiveConfig(scope({}))
    await new Promise(resolve => setTimeout(resolve, 0))
    const html = renderToStaticMarkup(h(ConfigCard, { t, scope: scope({}) }))
    expect(html).toContain('已从旧版设置迁移：音效')
    expect(html).toContain('知道了')
    expect(html).toContain('已迁移')
  })

  it('puts the scene label preference in the theme group', () => {
    const html = renderToStaticMarkup(h(ConfigCard, { t, scope: scope({}) }))
    expect(html).toContain('场景标签')
    expect(html).toContain('hv-cfg-segmented')
    expect(html.match(/role="radio" aria-checked="true"/g)).toHaveLength(2)
    const themeAt = html.indexOf('主题与场景')
    const labelsAt = html.indexOf('场景标签')
    const playbackAt = html.indexOf('声音与回放')
    expect(labelsAt).toBeGreaterThan(themeAt)
    expect(labelsAt).toBeLessThan(playbackAt)
  })

  it('reports the capabilities of the client it is given', () => {
    const services: Record<string, unknown> = {
      slots: { register: () => {}, inject: () => {} },
      locale: { bind: () => () => '' },
      sidebarRightTabs: { register: () => {} },
      configForms: { whileServed: () => {}, get: () => undefined },
      pluginNavigation: { openBundle: () => {} },
      uiWorkspace: { openSession: () => {} },
      layout: { selectPanel: () => {} },
    }
    const client = {
      get: (name: string): unknown => name === 'remote' ? { session: { page: () => {} } } : services[name],
    }
    const html = renderToStaticMarkup(h(ConfigCard, { t, scope: scope({}), client }))
    expect(html.match(/>已启用</g)).toHaveLength(8)
    expect(html).not.toContain('>缺失<')
  })

  it('falls back to the missing label without a client', () => {
    const html = renderToStaticMarkup(h(ConfigCard, { t, scope: scope({}) }))
    expect(html.match(/>缺失</g)).toHaveLength(8)
  })

  it('groups the card into the five documented sections', () => {
    const html = renderToStaticMarkup(h(ConfigCard, { t, scope: scope({}) }))
    const titles = ['入口与图标', '主题与场景', '声音与回放', '关于', '诊断']
    const positions = titles.map(title => html.indexOf(`>${title}<`))
    expect(positions.every(position => position >= 0)).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
    expect(html.match(/hv-cfg-grouptitle/g)).toHaveLength(titles.length)
    // Version, repository and the Star invite belong to Help & about, before diagnostics.
    const helpAt = html.indexOf('>关于<')
    const diagnosticsAt = html.indexOf('hv-cfg-group hv-diag')
    expect(html.indexOf('hv-settings-version-title')).toBeGreaterThan(helpAt)
    expect(html.indexOf('hv-github-row')).toBeGreaterThan(helpAt)
    expect(html.indexOf('hv-github-row')).toBeLessThan(diagnosticsAt)
    // The group divider belongs to the group, not to every row.
    expect(html).toContain('hv-cfg-group')
  })
})

describe('VersionSection update states', () => {
  const render = (state: 'checking' | 'current' | 'available' | 'unavailable', latest: string | null = null) =>
    renderToStaticMarkup(h(VersionSection, { t, info: { state, latest } }))

  it('reports when the installed release is current', () => {
    const html = render('current')
    expect(html).toContain('已是最新版本')
    expect(html).not.toContain(HIVE_RELEASES_URL)
  })

  it('links a newer release to DSH plugin details with a safe release fallback', () => {
    const html = render('available', '9.8.7')
    expect(html).toContain('发现新版本 v9.8.7')
    expect(html).toContain('查看更新')
    expect(html).toContain('href="' + HIVE_RELEASES_URL + '"')
    expect(html).toContain('target="_blank" rel="noopener noreferrer"')
  })

  it('offers an explicit retry when the registry cannot be reached', () => {
    const html = render('unavailable')
    expect(html).toContain('暂时无法检查更新')
    expect(html).toContain('重试')
  })
})
