import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DICT_EN, DICT_ZH, EYEBROW, plural } from '../src/client/i18n'
import { formatDuration } from '../src/client/utils'
import { OverviewPage } from '../src/client/components/OverviewPage'
import { ConfigCard } from '../src/client/components/ConfigCard'
import { AboutPanel, GardenGlossary, HelpMenu } from '../src/client/components/GardenHelp'
import { ReportOverlay } from '../src/client/components/ReportOverlay'
import { FullGarden } from '../src/client/components/HiveView'
import type { AmberGarden } from '../src/client/components/AtlasView'
import type { HiveAgentView, SwarmSnapshot } from '../src/client/model'
import type { HiveOverviewResult } from '../src/shared/overview'

type Dict = Record<string, string>

function translator(dict: Dict) {
  return (key: string, params: Record<string, string | number> = {}): string =>
    (dict[key] ?? key).replace(/\{(\w+)\}/g, (match, name: string) => name in params ? String(params[name]) : match)
}

const en = translator(DICT_EN)
const zh = translator(DICT_ZH)

function placeholdersOf(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1] as string).sort()
}

function cjkOf(html: string): string[] {
  return [...html.matchAll(/[\u4e00-\u9fff]+/g)].map(match => match[0])
}

const agents: HiveAgentView[] = [
  {
    id: 'main', displayName: 'Queen', isLead: true, running: true, failed: false, hue: 34, code: 'AA',
    tokensIn: 120, tokensOut: 240, cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: 0,
    toolCalls: 3, toolErrors: 0, writeOps: 1, assistantMessages: 1, compactions: 0, reclaimedTokens: 0,
    files: [], messages: [], open: [], recent: [], updatedAt: 2000, firstAt: 1000, lastAt: 2000,
  },
  {
    id: 'worker-a', displayName: 'Scout', isLead: false, running: true, failed: false, hue: 24, code: 'BB',
    tokensIn: 60, tokensOut: 120, cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: 0,
    toolCalls: 2, toolErrors: 1, writeOps: 0, assistantMessages: 1, compactions: 0, reclaimedTokens: 0,
    files: [], messages: [], open: [], recent: [], updatedAt: 2000, firstAt: 1000, lastAt: 2000,
  },
]

function snapshot(overrides: Partial<SwarmSnapshot> = {}): SwarmSnapshot {
  return {
    sessionId: 'main',
    title: 'Garden build',
    phase: 'working',
    agents,
    tasks: [
      { id: 't1', subject: 'Map the hive', status: 'in_progress', ownerId: 'worker-a', ownerName: 'Scout', blockedBy: [], ready: true, blocked: false },
      { id: 't2', subject: 'Build the comb', status: 'pending', blockedBy: ['t1'], ready: false, blocked: true },
    ],
    teamEnabled: true,
    totals: {
      inTokens: 12000, outTokens: 25000, cacheReadTokens: 6000, cacheWriteTokens: 300, reasoningTokens: 900,
      toolCalls: 18, toolErrors: 1, writeOps: 5, assistantMessages: 2, userMessages: 1, turns: 7, steps: 12,
      compactions: 1, reclaimedTokens: 800,
    },
    combo: 3, comboAt: 2000, bestCombo: 5, peakAgents: 2, observed: true,
    broadcasts: [{ id: 'b1', time: 2000, text: 'Scout read a file', tone: 'tool' }],
    firstAt: 1000, lastAt: 2000, eventTimes: [1000, 2000],
    ...overrides,
  }
}

function overview(): HiveOverviewResult {
  return {
    range: '30d', generatedAt: 2000, warming: false, scanned: 3, total: 3, failed: 0, truncated: false, stalledSessions: 0, fullReads: 0,
    lastActivityAt: 2000,
    totals: {
      hives: 2, workers: 1, sessions: 3, outTokens: 25000, inTokens: 12000,
      cacheReadTokens: 6000, cacheWriteTokens: 300, reasoningTokens: 900,
      honeyJars: 2, cacheHitRate: 32, toolCalls: 18, toolErrors: 1, toolSuccessRate: 94.4,
      filesTouched: 4, writeOps: 5, turns: 7, steps: 12, activeDays: 3,
    },
    days: [{ date: '2026-12-20', outTokens: 20000, inTokens: 8000, toolCalls: 14, toolErrors: 1, hives: 2, workers: 1 }],
    months: [{ month: '2026-12', outTokens: 25000, toolCalls: 18, hives: 3 }],
    heatmap: [{ date: '2026-12-20', outTokens: 20000, toolCalls: 14, hives: 2 }],
    tools: [{ name: 'bash', calls: 10, errors: 1, share: 0.56 }],
    files: [{ path: '/repo/hive/src/a.ts', name: 'a.ts', reads: 3, writes: 2, score: 7 }],
    projects: [{ cwd: '/repo/hive', label: 'hive', hives: 1, workers: 1, outTokens: 25000, toolCalls: 18 }],
    hives: [{
      id: 'main-1', title: 'Garden build', cwd: '/repo/hive', isWorker: false, createdAt: 1, updatedAt: 2000,
      outTokens: 20000, inTokens: 8000, honeyJars: 2, toolCalls: 14, toolErrors: 1, turns: 5, topFile: '/repo/hive/src/a.ts', topTool: 'bash',
    }],
  }
}

function amber(): AmberGarden {
  return {
    scene: { flowers: [], letter: false, open: () => {} },
    controls: null, inspector: null, timeline: null,
    selectedId: null, pick: () => {}, start: () => {}, loading: false,
    historyLoading: false, historyFailed: false, report: null,
  } as unknown as AmberGarden
}

describe('Chinese and English dictionaries', () => {
  it('keeps the same keys and placeholders in both locales', () => {
    expect(Object.keys(DICT_ZH).sort()).toEqual(Object.keys(DICT_EN).sort())
    for (const key of Object.keys(DICT_ZH)) {
      expect(placeholdersOf(DICT_ZH[key] as string), key).toEqual(placeholdersOf(DICT_EN[key] as string))
    }
  })

  it('keeps the brand eyebrow Latin in both locales', () => {
    expect(Object.values(EYEBROW)).toEqual([
      'HIVE LINK / COLONY OVERVIEW',
      'HIVE LINK / HARVEST',
    ])
    expect(cjkOf(Object.values(EYEBROW).join(' '))).toEqual([])
  })

  it('pluralises English counts and keeps Chinese counts flat', () => {
    expect(plural(en, 'overview.ready', 1)).toBe('1 session read')
    expect(plural(en, 'overview.ready', 2)).toBe('2 sessions read')
    expect(plural(en, 'overview.failed', 1)).toBe('1 session couldn’t be read')
    expect(plural(en, 'overview.tools.count', 2, { n: 2 })).toBe('2 calls')
    expect(plural(en, 'overview.hive.tools', 1)).toBe('1 tool call')
    expect(plural(en, 'overview.projects.workers', 1, { workers: 1 })).toBe('1 worker')
    expect(plural(en, 'ticker.expedition', 1)).toBe('The swarm is out · 1 worker online')
    expect(plural(en, 'amber.flowers', 2)).toBe('2 flowers visited')
    expect(plural(en, 'amber.carried', 1)).toBe('1 jar of honey')
    expect(DICT_ZH['overview.ready.one']).toBe(DICT_ZH['overview.ready.other'])
    expect(plural(zh, 'overview.ready', 1)).toBe('已读取 1 个会话')
  })

  it('formats durations per locale', () => {
    expect(formatDuration(zh, 44_000)).toBe('44 秒')
    expect(formatDuration(zh, 192_000)).toBe('3 分 12 秒')
    expect(formatDuration(zh, 3_960_000)).toBe('1 小时 6 分')
    expect(formatDuration(en, 44_000)).toBe('44s')
    expect(formatDuration(en, 192_000)).toBe('3m 12s')
    expect(formatDuration(en, 3_960_000)).toBe('1h 6m')
  })
})

describe('English surfaces', () => {
  it('renders the colony overview without Chinese copy', () => {
    const html = renderToStaticMarkup(h(OverviewPage, { t: en, initialData: overview(), openSession: () => {}, backToConversation: () => {} }))
    expect(html).toContain(EYEBROW.overview)
    expect(html).toContain('Colony overview')
    expect(html).toContain('3 sessions read')
    expect(cjkOf(html)).toEqual([])
  })

  it('renders the settings card without Chinese copy', () => {
    const scope = { getSnapshot: () => ({ value: {} }), subscribe: () => () => {}, set: async () => true }
    const html = renderToStaticMarkup(h(ConfigCard, { t: en, scope }))
    expect(html).toContain('Hive Link settings')
    expect(html).toContain('Show Colony overview in the left sidebar')
    expect(cjkOf(html)).toEqual([])
  })

  it('renders the help menu, glossary and About without Chinese copy', () => {
    const menu = renderToStaticMarkup(h(HelpMenu, {
      t: en, replaying: false, onGuide: () => {}, onGlossary: () => {}, onAbout: () => {},
    }))
    expect(menu).toContain('Getting started')
    expect(menu).toContain('Garden glossary')
    expect(cjkOf(menu)).toEqual([])
    const glossary = renderToStaticMarkup(h(GardenGlossary, { t: en, onBack: () => {} }))
    expect(glossary).toContain('Main session')
    expect(glossary).toContain('Turn ended')
    expect(cjkOf(glossary)).toEqual([])
    const about = renderToStaticMarkup(h(AboutPanel, { t: en, onBack: () => {} }))
    expect(about).toContain('Reads local session logs only. Nothing is uploaded.')
    expect(cjkOf(about)).toEqual([])
  })

  it('renders the harvest card without Chinese copy or a repeated MVP name', () => {
    const html = renderToStaticMarkup(h(ReportOverlay, { snapshot: snapshot({ phase: 'victory' }), t: en, onClose: () => {} }))
    expect(html).toContain(EYEBROW.harvest)
    expect(html).toContain('Home with honey')
    const mvpCard = html.slice(html.indexOf('hv-report-card is-mvp'), html.indexOf('hv-report-card is-roster'))
    expect(mvpCard.match(/Scout/g) ?? []).toHaveLength(1)
    expect(cjkOf(html)).toEqual([])
  })

  it('renders the garden without Chinese copy', () => {
    const html = renderToStaticMarkup(h(FullGarden, {
      client: { get: () => undefined },
      sessionId: 'main',
      t: en,
      replay: { snapshot: snapshot(), clock: null, exit: () => {} },
      sidebar: false,
      amber: amber(),
    }))
    expect(html).toContain('Garden')
    expect(html).toContain('In progress')
    expect(cjkOf(html)).toEqual([])
  })
})
