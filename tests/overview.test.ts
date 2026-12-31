import { describe, expect, it, vi } from 'vitest'
import {
  aggregateHiveOverview,
  summarizeHiveSession,
  type HiveOverviewSessionHeader,
  type HiveOverviewSnapshotMeta,
} from '../src/shared/overview'
import { createOverviewService, overviewRoute, type OverviewSessionQuery } from '../src/host/overview'

const now = new Date(2026, 11, 21, 15, 0, 0).getTime()
const yesterday = new Date(2026, 11, 20, 10, 0, 0).getTime()
const earlier = new Date(2026, 11, 18, 9, 0, 0).getTime()
const old = new Date(2026, 11, 10, 9, 0, 0).getTime()

function event(seq: number, time: number, type: string, data: Record<string, unknown> = {}) {
  return { seq, time, type, data }
}

function mainHeader(): HiveOverviewSessionHeader {
  return { id: 'main-1', createdAt: yesterday, cwd: '/repo/hive' }
}

const mainEvents = [
  event(0, yesterday, 'session/title', { title: '蜂园搭建' }),
  event(1, yesterday, 'turn/start', { turn: 1 }),
  event(2, yesterday, 'step/start', { turn: 1, step: 1 }),
  event(3, yesterday + 1000, 'user/message', { message: { role: 'user' } }),
  event(4, yesterday + 2000, 'assistant/message', {
    usage: { inputTokens: 1000, outputTokens: 6000, cacheReadTokens: 4000, cacheWriteTokens: 100, reasoningTokens: 200 },
  }),
  event(5, yesterday + 3000, 'tool/call', { callId: 'c1', name: 'read', arguments: JSON.stringify({ file_path: '/repo/hive/src/a.ts' }) }),
  event(6, yesterday + 3500, 'tool/result', { message: { toolCallId: 'c1', isError: false } }),
  event(7, yesterday + 4000, 'tool/call', { callId: 'c2', name: 'edit', arguments: JSON.stringify({ file_path: '/repo/hive/src/a.ts' }) }),
  event(8, yesterday + 4500, 'tool/call', { callId: 'c3', name: 'bash', arguments: JSON.stringify({ command: 'ls' }) }),
  event(9, yesterday + 5000, 'tool/result', { message: { toolCallId: 'c2', isError: false } }),
  event(10, yesterday + 5500, 'tool/result', { message: { toolCallId: 'c3', isError: true }, error: { name: 'Boom' } }),
  event(11, now - 3600000, 'assistant/message', {
    usage: { inputTokens: 500, outputTokens: 4000, cacheReadTokens: 1000 },
  }),
]

const workerHeader: HiveOverviewSessionHeader = {
  id: 'worker-1', createdAt: yesterday, cwd: '/repo/hive', parentSession: 'main-1', origin: 'subagent',
}

const workerEvents = [
  event(0, yesterday + 6000, 'tool/call', { callId: 'w1', name: 'write', arguments: JSON.stringify({ file_path: '/repo/hive/src/b.ts' }) }),
  event(1, yesterday + 6100, 'tool/result', { message: { toolCallId: 'w1', isError: false } }),
  event(2, earlier, 'assistant/message', { usage: { inputTokens: 200, outputTokens: 1000 } }),
]

const oldHeader: HiveOverviewSessionHeader = { id: 'old-1', createdAt: old, cwd: '/repo/other' }
const oldEvents = [
  event(0, old, 'session/title', { title: '旧蜂巢' }),
  event(1, old, 'assistant/message', { usage: { inputTokens: 300, outputTokens: 5000 } }),
]

const meta: HiveOverviewSnapshotMeta = {
  now, generatedAt: now, warming: false, scanned: 3, total: 3, failed: 0, truncated: false, stalledSessions: 0, fullReads: 0,
}

describe('Hive overview summarisation', () => {
  it('buckets tokens, tools, errors and files by local day without storing message bodies', () => {
    const summary = summarizeHiveSession(mainHeader(), 0, mainEvents)
    expect(summary).not.toBeNull()
    expect(summary?.title).toBe('蜂园搭建')
    expect(summary?.isWorker).toBe(false)
    expect(Object.keys(summary?.days ?? {})).toHaveLength(2)
    const day = summary?.days['2026-12-20']
    expect(day?.outTokens).toBe(6000)
    expect(day?.inTokens).toBe(1000)
    expect(day?.cacheReadTokens).toBe(4000)
    expect(day?.reasoningTokens).toBe(200)
    expect(day?.turns).toBe(1)
    expect(day?.steps).toBe(1)
    expect(day?.userMessages).toBe(1)
    expect(day?.toolCalls).toBe(3)
    expect(day?.toolErrors).toBe(1)
    expect(day?.writeOps).toBe(1)
    expect(day?.tools.bash).toEqual({ calls: 1, errors: 1 })
    expect(day?.files['/repo/hive/src/a.ts']).toEqual({ reads: 1, writes: 1 })
    expect(JSON.stringify(summary)).not.toContain('"command"')
  })

  it('skips inherited events and recognises subagent workers', () => {
    const inherited = summarizeHiveSession(workerHeader, 2, workerEvents)
    expect(inherited?.isWorker).toBe(true)
    expect(inherited?.days['2026-12-20']).toBeUndefined()
    expect(inherited?.days['2026-12-18']?.outTokens).toBe(1000)
  })

  it('aggregates range-filtered totals, top tables, projects, and recent hives', () => {
    const sessions = [
      summarizeHiveSession(mainHeader(), 0, mainEvents),
      summarizeHiveSession(workerHeader, 0, workerEvents),
      summarizeHiveSession(oldHeader, 0, oldEvents),
    ].filter(summary => summary !== null)

    const seven = aggregateHiveOverview(sessions, '7d', meta)
    expect(seven.days).toHaveLength(7)
    expect(seven.totals).toMatchObject({
      hives: 1, workers: 1, sessions: 2, outTokens: 11000, honeyJars: 1,
      toolCalls: 4, toolErrors: 1, filesTouched: 2, turns: 1, steps: 1,
      writeOps: 2,
    })
    expect(seven.totals.toolSuccessRate).toBe(75)
    expect(seven.days.find(day => day.date === '2026-12-20')).toMatchObject({
      outTokens: 6000, toolCalls: 4, hives: 2, workers: 1,
    })
    expect(seven.tools[0]?.calls).toBeGreaterThan(0)
    expect(seven.files[0]?.name).toBe('a.ts')
    expect(seven.files[0]?.score).toBe(3)
    expect(seven.projects[0]).toMatchObject({ label: 'hive', hives: 1, workers: 1, outTokens: 11000 })
    expect(seven.hives).toHaveLength(1)
    expect(seven.workerHives).toHaveLength(1)
    expect(seven.hives.find(hive => hive.id === 'main-1')?.toolErrors).toBe(1)
    expect(seven.heatmap).toHaveLength(56)
    expect(seven.heatmap.find(cell => cell.date === '2026-12-10')?.outTokens).toBe(5000)
    expect(seven.totals.activeDays).toBe(3)

    const all = aggregateHiveOverview(sessions, 'all', meta)
    expect(all.totals.hives).toBe(2)
    expect(all.totals.outTokens).toBe(16000)
    expect(all.months).toEqual([{ month: '2026-12', outTokens: 16000, toolCalls: 4, hives: 3 }])
  })
})

describe('Hive overview host service', () => {
  function fixture() {
    const reads: string[] = []
    const records = [
      { header: { ...mainHeader(), title: '蜂园搭建' }, live: false },
      { header: { ...workerHeader, title: undefined }, live: true },
    ]
    const events = new Map<string, readonly unknown[]>([
      ['main-1', mainEvents],
      ['worker-1', workerEvents],
    ])
    const query: OverviewSessionQuery = {
      listSessions: vi.fn(async () => records),
      readSession: vi.fn(async (id: string) => {
        reads.push(id)
        return {
          session: id === 'main-1' ? mainHeader() : workerHeader,
          inheritedEventCount: 0,
          events: events.get(id) ?? [],
        }
      }),
    }
    return { query, reads }
  }

  it('returns a warming snapshot, fills the cache, and reuses cold summaries', async () => {
    let clock = now
    const { query } = fixture()
    const service = createOverviewService(query, () => clock)
    const first = service.snapshot('7d')
    expect(first.warming).toBe(true)
    expect(first.total).toBe(0)
    await service.whenIdle()
    const second = service.snapshot('7d')
    expect(second.warming).toBe(false)
    expect(second.scanned).toBe(2)
    expect(second.total).toBe(2)
    expect(second.totals.outTokens).toBe(11000)
    expect(query.readSession).toHaveBeenCalledTimes(2)

    clock += 16000
    service.snapshot('7d')
    await service.whenIdle()
    expect(query.readSession).toHaveBeenCalledTimes(3)
    expect(vi.mocked(query.readSession).mock.calls.map(call => call[0])).toEqual(['main-1', 'worker-1', 'worker-1'])
  })

  it('serves POST range and refresh options as JSON', async () => {
    const { query } = fixture()
    const service = createOverviewService(query)
    const response = await overviewRoute(service)(new Request('http://local/api/dsh-hive-link/overview', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ range: 'all' }),
    }))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const body = await response.json() as { range: string; warming: boolean }
    expect(body.range).toBe('all')
    expect(body.warming).toBe(true)
    await service.whenIdle()
  })
})
