import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { aggregateHiveOverview, type HiveOverviewDay, type HiveOverviewResult, type HiveOverviewSession } from '../src/shared/overview'
import { OverviewPage } from '../src/client/components/OverviewPage'
import { DICT_ZH } from '../src/client/i18n'
import { deltaOf, heatGrid, pathTail, weekdayOf } from '../src/client/components/overview/model'

const t = (key: string, params: Record<string, string | number> = {}) =>
  (DICT_ZH[key] ?? key).replace(/\{(\w+)\}/g, (match, name: string) => name in params ? String(params[name]) : match)

const NOW = new Date(2026, 11, 31, 12, 0, 0).getTime()

function keyOf(offset: number): string {
  const date = new Date(2026, 11, 31 - offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function day(outTokens: number, toolCalls: number, files: Record<string, { reads: number; writes: number }> = {}): HiveOverviewDay {
  return {
    inTokens: outTokens, cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: 0,
    turns: 1, steps: 2, userMessages: 1, assistantMessages: 1,
    outTokens, toolCalls, toolErrors: 0, writeOps: 0,
    tools: toolCalls > 0 ? { bash: { calls: toolCalls, errors: 0 } } : {},
    files,
  }
}

function session(overrides: Partial<HiveOverviewSession> = {}): HiveOverviewSession {
  return {
    id: 'main', title: '蜂园', cwd: '/repo/hive', isWorker: false,
    createdAt: 1, firstAt: 1, lastAt: NOW,
    days: { [keyOf(1)]: day(1000, 5, { '/repo/hive/src/a.ts': { reads: 2, writes: 1 } }) },
    ...overrides,
  }
}

function meta() {
  return {
    now: NOW, generatedAt: NOW, warming: false, scanned: 1, total: 1, failed: 0,
    truncated: false, stalledSessions: 0, fullReads: 0,
  } as const
}

describe('Overview aggregation (F3)', () => {
  it('returns the same-rule previous period, Top-N totals and the schema version', () => {
    const result = aggregateHiveOverview([session({
      days: {
        [keyOf(1)]: day(1000, 5, { '/repo/hive/src/a.ts': { reads: 2, writes: 1 } }),
        [keyOf(31)]: day(500, 2),
      },
    })], '30d', meta())
    expect(result.totals.outTokens).toBe(1000)
    expect(result.prevTotals?.outTokens).toBe(500)
    expect(result.prevTotals?.toolCalls).toBe(2)
    expect(result.compareRange).toEqual({ from: keyOf(59), to: keyOf(30) })
    expect(result.schemaVersion).toBe('0.7.0')
    expect(result.topN).toEqual({
      tools: { shown: 8, total: 1 },
      files: { shown: 6, total: 1 },
      projects: { shown: 5, total: 1 },
      hives: { shown: 12, total: 1 },
    })
    expect(result.heatmapMeta).toEqual({ weeks: 8, start: keyOf(55), end: keyOf(0) })
  })

  it('omits the comparison for the all-time range instead of faking 0%', () => {
    const result = aggregateHiveOverview([session()], 'all', meta())
    expect(result.prevTotals).toBeUndefined()
    expect(result.compareRange).toBeUndefined()
    expect(result.totals.outTokens).toBe(1000)
  })

  it('reports no comparison when the previous period is empty', () => {
    const result = aggregateHiveOverview([session()], '7d', meta())
    expect(result.prevTotals).toBeUndefined()
    expect(result.compareRange).toEqual({ from: keyOf(13), to: keyOf(7) })
  })

  it('applies the workspace filter in the aggregation layer and echoes it', () => {
    const other = session({ id: 'other', cwd: '/repo/other', days: { [keyOf(1)]: day(700, 1) } })
    const all = aggregateHiveOverview([session(), other], '30d', meta())
    expect(all.totals.outTokens).toBe(1700)
    expect(all.filters).toBeUndefined()
    const filtered = aggregateHiveOverview([session(), other], '30d', { ...meta(), filters: { cwd: '/repo/other' } })
    expect(filtered.totals.outTokens).toBe(700)
    expect(filtered.totals.hives).toBe(1)
    expect(filtered.filters).toEqual({ cwd: '/repo/other' })
    expect(filtered.projects).toHaveLength(1)
  })

  it('keeps worker runs inside the main-session hive count', () => {
    const worker = session({ id: 'worker', isWorker: true, parentSession: 'main', days: { [keyOf(1)]: day(300, 1) } })
    const result = aggregateHiveOverview([session(), worker], '30d', meta())
    expect(result.totals.hives).toBe(1)
    expect(result.totals.workers).toBe(1)
    expect(result.totals.sessions).toBe(2)
    // Product I: the recent list holds main sessions only; sub-agents are listed
    // separately and appear only when the reader asks for them.
    expect(result.hives).toHaveLength(1)
    expect(result.hives[0]?.id).toBe('main')
    expect(result.workerHives).toHaveLength(1)
    expect(result.workerHives?.[0]?.id).toBe('worker')
  })

  it('caps the payload but reports how many rows exist', () => {
    const tools = Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`tool-${index}`, { calls: 12 - index, errors: 0 }]))
    const files = Object.fromEntries(Array.from({ length: 9 }, (_, index) => [`/repo/f${index}.ts`, { reads: 9 - index, writes: 0 }]))
    const sessions = Array.from({ length: 15 }, (_, index) => session({
      id: `s-${index}`,
      createdAt: index,
      lastAt: NOW - index,
      days: { [keyOf(1)]: { ...day(100, 1, files), tools } },
    }))
    const result = aggregateHiveOverview(sessions, '30d', meta())
    // The payload keeps enough rows for「查看全部」; the cards still start at
    // their default counts and `topN.shown` says how many.
    expect(result.tools).toHaveLength(12)
    expect(result.files).toHaveLength(9)
    expect(result.hives).toHaveLength(15)
    expect(result.topN?.tools).toEqual({ shown: 8, total: 12 })
    expect(result.topN?.files).toEqual({ shown: 6, total: 9 })
    expect(result.topN?.hives).toEqual({ shown: 12, total: 15 })
  })
})

describe('Deltas and heat layout helpers', () => {
  it('formats direction-only deltas with the documented rules', () => {
    expect(deltaOf(100, 100)).toEqual({ kind: 'flat', text: '0%' })
    expect(deltaOf(100.02, 100)).toEqual({ kind: 'flat', text: '0%' })
    expect(deltaOf(112.4, 100)).toEqual({ kind: 'up', text: '+12%' })
    expect(deltaOf(104, 100)).toEqual({ kind: 'up', text: '+4.0%' })
    expect(deltaOf(96, 100)).toEqual({ kind: 'down', text: '−4.0%' })
    expect(deltaOf(0, 100)).toEqual({ kind: 'down', text: '−100%' })
    expect(deltaOf(10, 0)).toEqual({ kind: 'new', text: '+' })
    expect(deltaOf(0, 0)).toEqual({ kind: 'flat', text: '0%' })
    expect(deltaOf(10, undefined)).toEqual({ kind: 'none', text: '—' })
  })

  it('aligns every heat cell to its weekday row with month labels', () => {
    const cells = Array.from({ length: 56 }, (_, index) => {
      const date = new Date(2026, 11, 31 - (55 - index))
      return {
        date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
        outTokens: index, toolCalls: 0, hives: 0,
      }
    })
    const columns = heatGrid(cells)
    expect(columns.length).toBeGreaterThanOrEqual(8)
    expect(columns.length).toBeLessThanOrEqual(9)
    for (const column of columns) expect(column.cells).toHaveLength(7)
    const placed = columns.flatMap(column => column.cells).filter(cell => cell !== null)
    expect(placed).toHaveLength(56)
    placed.forEach(cell => {
      const column = columns.find(item => item.cells.includes(cell))
      const row = column?.cells.indexOf(cell) ?? -1
      expect(row).toBe(weekdayOf(cell.date + ''))
    })
    expect(columns.filter(column => column.showMonth).length).toBeGreaterThanOrEqual(1)
  })

  it('shortens paths to a readable tail', () => {
    expect(pathTail('C:\\Users\\a\\proj\\src\\client\\a.ts')).toBe('client / a.ts')
    expect(pathTail('/repo/hive/src/a.ts')).toBe('src / a.ts')
    expect(pathTail('a.ts')).toBe('a.ts')
  })
})

function page(overrides: Partial<HiveOverviewResult> = {}): HiveOverviewResult {
  const base = aggregateHiveOverview([session({
    days: {
      [keyOf(1)]: day(1000, 5, { '/repo/hive/src/a.ts': { reads: 2, writes: 1 } }),
      [keyOf(31)]: day(500, 2),
    },
  })], '30d', meta())
  return { ...base, ...overrides }
}

describe('Overview page analysis layer (F3)', () => {
  it('shows four KPIs with previous-period deltas', () => {
    const html = renderToStaticMarkup(h(OverviewPage, { t, initialData: page(), openSession: () => {} }))
    expect(html.match(/class="hv-ov-kpi is-/g)).toHaveLength(4)
    expect(html).toContain('▲')
    expect(html).toContain('+100%')
    expect(html).toContain('较前 30 天')
    // No sub-agent sessions in this fixture, so the folded-worker note is hidden.
    expect(html).not.toContain('工蜂已并入')
  })

  it('degrades to 暂无可比数据 when the payload has no previous totals', () => {
    const html = renderToStaticMarkup(h(OverviewPage, { t, initialData: page({ prevTotals: undefined, compareRange: undefined }) }))
    expect(html).toContain('暂无可比数据')
    expect(html).not.toContain('伪')
  })

  it('renders Top-N captions and the fixed heatmap note', () => {
    const data = page()
    const html = renderToStaticMarkup(h(OverviewPage, { t, initialData: { ...data, topN: { tools: { shown: 1, total: 20 }, files: { shown: 1, total: 9 }, projects: { shown: 1, total: 4 }, hives: { shown: 1, total: 30 } } } }))
    expect(html).toContain('前 1 / 共 20')
    expect(html).toContain('前 1 / 共 30')
    expect(html).toContain('固定近 8 周')
    expect(html).toContain('数据表')
    expect(html).toContain('全部')
    expect(html).toContain('统计口径')
    expect(html).toContain('0.7.0')
  })

  it('keeps the Windows project name and the full path in the title', () => {
    const data = page({
      hives: [{ id: 'w', title: 'windows', cwd: 'C:\\Users\\a\\proj', isWorker: false, createdAt: 1, updatedAt: NOW, outTokens: 10, inTokens: 1, honeyJars: 0, toolCalls: 1, toolErrors: 0, turns: 1 }],
    })
    const html = renderToStaticMarkup(h(OverviewPage, { t, initialData: data }))
    expect(html).toContain('proj')
    expect(html).toContain('title="C:\\Users\\a\\proj"')
  })
})
