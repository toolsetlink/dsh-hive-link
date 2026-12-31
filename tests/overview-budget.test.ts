import { describe, expect, it } from 'vitest'
import { createOverviewService, type OverviewSessionQuery, type OverviewSessionRecord } from '../src/host/overview'

const now = Date.now()

function record(id: string, live: boolean, createdAt = 1): OverviewSessionRecord {
  return { header: { id, createdAt, cwd: '/repo/hive' }, live }
}

function snapshotOf(id: string, createdAt = 1) {
  return {
    session: { id, createdAt, cwd: '/repo/hive' },
    inheritedEventCount: 0,
    events: [{ seq: 1, time: now, type: 'assistant/message', data: { usage: { outputTokens: 10 } } }],
  }
}

describe('overview scan budget', () => {
  it('returns before a hung session read and reports it as stalled', async () => {
    const records = [record('a', true), record('b', true)]
    const query: OverviewSessionQuery = {
      listSessions: async () => records,
      readSession: () => new Promise(() => { /* never settles */ }),
    }
    const service = createOverviewService(query, () => now, { sessionBudgetMs: 25, scanBudgetMs: 60 })
    const started = performance.now()
    service.snapshot('30d')
    await service.whenIdle()
    const result = service.snapshot('30d')
    expect(performance.now() - started).toBeLessThan(1000)
    expect(result.stalledSessions).toBeGreaterThan(0)
    expect(result.failed).toBe(0)
    expect(result.scanned).toBe(2)
  })

  it('reuses a live session inside the TTL instead of re-reading it', async () => {
    let reads = 0
    const query: OverviewSessionQuery = {
      listSessions: async () => [record('a', true)],
      readSession: async id => {
        reads += 1
        return snapshotOf(id)
      },
    }
    const service = createOverviewService(query, () => now)
    service.snapshot('30d')
    await service.whenIdle()
    expect(reads).toBe(1)
    expect(service.snapshot('30d').fullReads).toBe(1)
    await service.whenIdle()
    expect(reads).toBe(1)
  })

  it('marks a finished session read as a full read', async () => {
    const query: OverviewSessionQuery = {
      listSessions: async () => [record('done', false)],
      readSession: async id => snapshotOf(id),
    }
    const service = createOverviewService(query, () => now)
    service.snapshot('30d')
    await service.whenIdle()
    const result = service.snapshot('30d')
    expect(result.fullReads).toBe(1)
    expect(result.stalledSessions).toBe(0)
  })
})
