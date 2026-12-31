import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AboutPanel, GardenGlossary, HelpMenu } from '../src/client/components/GardenHelp'
import { DICT_ZH } from '../src/client/i18n'
import { HIVE_LICENSE_URL, HIVE_REPOSITORY_URL } from '../src/client/themes'
import { resetGuideForTests } from '../src/client/guide'
import { resetStarPromptForTests } from '../src/client/starPrompt'

const t = (key: string) => DICT_ZH[key] ?? key

beforeEach(() => {
  resetGuideForTests()
  resetStarPromptForTests()
  vi.stubGlobal('localStorage', {
    length: 0,
    clear: () => {},
    getItem: () => null,
    key: () => null,
    removeItem: () => {},
    setItem: () => {},
  })
})

describe('Garden help menu', () => {
  it('offers the guide, the glossary and About as menu items', () => {
    const html = renderToStaticMarkup(h(HelpMenu, {
      t, replaying: false, onGuide: () => {}, onGlossary: () => {}, onAbout: () => {},
    }))
    expect(html).toContain('role="menu"')
    expect(html.match(/role="menuitem"/g)).toHaveLength(3)
    expect(html).toContain('新手引导')
    expect(html).toContain('蜂园词典')
    expect(html).toContain('关于 Hive Link')
    expect(html).not.toContain('disabled=""')
  })

  it('disables the guide during replay and explains why', () => {
    const html = renderToStaticMarkup(h(HelpMenu, {
      t, replaying: true, onGuide: () => {}, onGlossary: () => {}, onAbout: () => {},
    }))
    expect(html).toContain('disabled=""')
    expect(html).toContain('回放中不可用')
  })
})

describe('Garden glossary', () => {
  it('maps every metaphor to its function and offers one way back', () => {
    const html = renderToStaticMarkup(h(GardenGlossary, { t, onBack: () => {} }))
    expect(html.match(/hv-help-glossary-row/g)).toHaveLength(9)
    for (const term of ['蜜蜂', '蜂后', '花', '蜂巢', '蜜脾', '封盖', '清巢', '收获卡', '来信']) {
      expect(html).toContain(`<dt>${term}</dt>`)
    }
    expect(html).toContain('主会话')
    expect(html).toContain('上下文窗口')
    expect(html).toContain('返回帮助')
    expect(html.match(/<button/g)).toHaveLength(1)
  })
})

describe('About panel', () => {
  it('lists version, licence, repository and the data note', () => {
    const html = renderToStaticMarkup(h(AboutPanel, { t, onBack: () => {} }))
    expect(html).toContain('id="hv-about-title"')
    expect(html).toContain('关于 Hive Link')
    expect(html).toContain('href="' + HIVE_LICENSE_URL + '"')
    expect(html).toContain('href="' + HIVE_REPOSITORY_URL + '"')
    expect(html).toContain('只读取本机会话日志，不上传。')
    expect(html).toContain('在 GitHub 上 Star')
    expect(html).toContain('版本与更新')
    expect(html).toContain('rel="noopener noreferrer"')
  })

  it('keeps the Star invitation out until the guide is done', () => {
    const html = renderToStaticMarkup(h(AboutPanel, { t, onBack: () => {} }))
    expect(html).not.toContain('hv-star-invite')
    expect(html).toContain('hv-about-star')
  })
})
