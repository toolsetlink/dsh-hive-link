import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { OverviewPage } from '../src/client/components/OverviewPage'
import { DICT_ZH } from '../src/client/i18n'
import type { HiveOverviewResult } from '../src/shared/overview'

const t = (key: string, params: Record<string, string | number> = {}) =>
  (DICT_ZH[key] ?? key).replace(/\{(\w+)\}/g, (match, name: string) => name in params ? String(params[name]) : match)

function result(overrides: Partial<HiveOverviewResult> = {}): HiveOverviewResult {
  return {
    range: '30d', generatedAt: Date.now(), warming: false, scanned: 3, total: 3, failed: 0, truncated: false, stalledSessions: 0, fullReads: 0,
    lastActivityAt: Date.now(),
    totals: {
      hives: 2, workers: 1, sessions: 3, outTokens: 25000, inTokens: 12000,
      cacheReadTokens: 6000, cacheWriteTokens: 300, reasoningTokens: 900,
      honeyJars: 2, cacheHitRate: 32, toolCalls: 18, toolErrors: 1, toolSuccessRate: 94.4,
      filesTouched: 4, writeOps: 5, turns: 7, steps: 12, activeDays: 3,
    },
    days: [
      { date: '2026-12-20', outTokens: 20000, inTokens: 8000, toolCalls: 14, toolErrors: 1, hives: 2, workers: 1 },
      { date: '2026-12-21', outTokens: 5000, inTokens: 4000, toolCalls: 4, toolErrors: 0, hives: 1, workers: 0 },
    ],
    months: [{ month: '2026-12', outTokens: 25000, toolCalls: 18, hives: 3 }],
    heatmap: [
      { date: '2026-12-20', outTokens: 20000, toolCalls: 14, hives: 2 },
      { date: '2026-12-21', outTokens: 5000, toolCalls: 4, hives: 1 },
    ],
    tools: [
      { name: 'bash', calls: 10, errors: 1, share: 0.56 },
      { name: 'read', calls: 8, errors: 0, share: 0.44 },
    ],
    files: [
      { path: '/repo/hive/src/a.ts', name: 'a.ts', reads: 3, writes: 2, score: 7 },
    ],
    projects: [
      { cwd: '/repo/hive', label: 'hive', hives: 2, workers: 1, outTokens: 25000, toolCalls: 18 },
    ],
    hives: [
      {
        id: 'main-1', title: '蜂园搭建', cwd: '/repo/hive', isWorker: false, createdAt: 1, updatedAt: Date.now(),
        outTokens: 20000, inTokens: 8000, honeyJars: 2, toolCalls: 14, toolErrors: 1, turns: 5, topFile: '/repo/hive/src/a.ts', topTool: 'bash',
      },
    ],
    ...overrides,
  }
}

describe('Hive overview page', () => {
  it('renders the colony KPIs, honey trend, tools, files, projects and recent hive', () => {
    const html = renderToStaticMarkup(h(OverviewPage, {
      t, initialData: result(), openSession: () => {}, backToConversation: () => {},
    }))
    expect(html).toContain('蜂群总览')
    expect(html).toContain('近 7 天')
    expect(html).toContain('近 30 天')
    expect(html).toContain('全部')
    expect(html).toContain('返回对话')
    expect(html).toContain('采蜜趋势')
    expect(html).toContain('花期热力')
    expect(html).toContain('采集工具')
    expect(html).toContain('最近蜂巢')
    expect(html).toContain('工作区花圃')
    expect(html).toContain('蜂园搭建')
    expect(html).toContain('bash')
    expect(html).toContain('a.ts')
    expect(html).toContain('hive')
    expect(html).toContain('25k')
    expect(html).toContain('hv-ov-heatcell is-4')
    expect(html).toContain('<button type="button" class="hv-ov-hive"')
  })

  it('renders an empty-state instead of an empty grid', () => {
    const html = renderToStaticMarkup(h(OverviewPage, {
      t,
      initialData: result({
        totals: { ...result().totals, hives: 0, workers: 0, sessions: 0, outTokens: 0 },
        days: [], tools: [], files: [], projects: [], hives: [],
      }),
    }))
    expect(html).toContain('还没有可展示的采蜜记录')
    expect(html).not.toContain('hv-ov-grid')
  })

  it('shows a human error line and keeps the raw message inside details', () => {
    const html = renderToStaticMarkup(h(OverviewPage, {
      t,
      initialData: result({
        total: 0, scanned: 0, warming: false, lastError: 'Overview request failed (404)',
        totals: { ...result().totals, hives: 0, workers: 0, sessions: 0, outTokens: 0 },
        days: [], tools: [], files: [], projects: [], hives: [],
      }),
    }))
    expect(html).toContain('暂时读不到这台机器的会话日志')
    expect(html).toContain('<details class="hv-ov-details">')
    const visible = html.slice(0, html.indexOf('<details'))
    expect(visible).not.toContain('Overview request failed')
    expect(html).toContain('重新读取')
  })

  it('shows the loading state before the first response', () => {
    const html = renderToStaticMarkup(h(OverviewPage, { t }))
    expect(html).toContain('正在叫醒蜂群…')
    expect(html).toContain('HIVE LINK / COLONY OVERVIEW')
    expect(html).toContain('hv-ov-loading')
  })
})
