import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SettingsOverlay } from '../src/client/components/SettingsOverlay'
import { StarPrompt } from '../src/client/components/StarPrompt'
import { VersionSection } from '../src/client/components/VersionSection'
import { DICT_ZH } from '../src/client/i18n'
import { HIVE_REPOSITORY_URL, THEME_BUG_URL, THEME_GUIDE_URL, THEME_ISSUES_URL, THEME_PROPOSAL_URL } from '../src/client/themes'
import { HIVE_RELEASES_URL, HIVE_VERSION } from '../src/client/version'

const t = (key: string, params: Record<string, string | number> = {}) =>
  (DICT_ZH[key] ?? key).replace(/\{(\w+)\}/g, (match, name: string) => name in params ? String(params[name]) : match)

describe('SettingsOverlay theme gallery', () => {
  const html = renderToStaticMarkup(h(SettingsOverlay, { t, onClose: () => {} }))

  it('shows the installed version and update status before the other sections', () => {
    expect(html).toContain('版本与更新')
    expect(html).toContain('当前版本')
    expect(html).toContain('v' + HIVE_VERSION)
    expect(html).toContain('正在检查更新…')
    expect(html.indexOf('hv-version-section')).toBeGreaterThan(html.indexOf('hv-settings-title'))
    expect(html.indexOf('hv-version-section')).toBeLessThan(html.indexOf('hv-theme-section'))
  })

  it('puts the current theme card above the sound controls', () => {
    expect(html).toContain('hv-theme-card is-current')
    expect(html).toContain('晴昼蜂园')
    expect(html).toContain('当前')
    expect(html).toContain('共建新主题')
    expect(html.indexOf('hv-settings-subtitle')).toBeGreaterThanOrEqual(0)
    expect(html.indexOf('hv-settings-subtitle')).toBeLessThan(html.indexOf('id="hv-settings-volume"'))
  })

  it('renders the guide, proposal, bug and issue links as safe external links', () => {
    const escaped = (url: string) => url.replaceAll('&', '&amp;')
    for (const url of [THEME_GUIDE_URL, THEME_PROPOSAL_URL, THEME_BUG_URL, THEME_ISSUES_URL]) {
      expect(html).toContain('href="' + escaped(url) + '"')
    }
    expect(html).toContain('href="' + HIVE_REPOSITORY_URL + '"')
    expect(html.match(/target="_blank"/g)).toHaveLength(6)
    expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(6)
    expect(html.match(/（在新窗口打开）/g)).toHaveLength(6)
  })

  it('shows the repository address and Star action in the GitHub section before the footer', () => {
    expect(html).toContain('hv-github-section')
    expect(html).toContain(HIVE_REPOSITORY_URL)
    expect(html.match(new RegExp('href="' + HIVE_REPOSITORY_URL + '"', 'g'))).toHaveLength(2)
    expect(html).toContain('aria-label="在 GitHub 上给 Hive Link 点 Star（在新窗口打开）"')
    expect(html.indexOf('hv-github-section')).toBeGreaterThan(html.indexOf('id="hv-settings-volume"'))
    expect(html.indexOf('hv-github-section')).toBeLessThan(html.indexOf('hv-settings-foot'))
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
    expect(html).toContain('type="button"')
    expect(html).toContain('重试')
  })
})

describe('StarPrompt modal', () => {
  const html = renderToStaticMarkup(h(StarPrompt, { t, onStar: () => {}, onLater: () => {}, onNever: () => {} }))

  it('is a centered modal that links to the repository and offers both dismissals', () => {
    expect(html).toContain('class="hv-star-layer"')
    expect(html).toContain('role="dialog" aria-modal="true"')
    expect(html).toContain('aria-labelledby="hv-star-title"')
    expect(html).toContain('aria-describedby="hv-star-body"')
    expect(html).toContain('喜欢这座蜂园吗？')
    expect(html).toContain('去 GitHub 给 Hive Link 点个 Star，让更多人发现它。')
    expect(html).toContain('href="' + HIVE_REPOSITORY_URL + '"')
    expect(html).toContain('target="_blank" rel="noopener noreferrer"')
    expect(html).toContain('去 GitHub Star')
    expect(html).toContain('以后再说')
    expect(html).toContain('不再提示')
  })
})
