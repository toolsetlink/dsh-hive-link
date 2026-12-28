import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildFamily, type SwarmSnapshot } from '../src/client/model'
import { readFlights } from '../src/client/replay'
import { bindSessionRemote, resetSessionRemote, sessionRemoteOf } from '../src/client/sessionRemote'

const t = (key: string) => key
const signal = new AbortController().signal
const live: SwarmSnapshot = {
  ...buildFamily({ byId: {
    lead: { id: 'lead', projectionValues: { hive: { counts: { outTokens: 91000 } } } },
    bee: { id: 'bee', origin: 'subagent', parentId: 'lead', projectionValues: { hive: { cut: 2 } } },
  } }, 'lead', t),
  phase: 'idle', combo: 0, comboAt: 0, bestCombo: 0, peakAgents: 2, observed: true, broadcasts: [], eventTimes: [],
}

function row(seq: number, type: string, data = {}) {
  return { event: { seq, time: seq * 1000 + 1, type, data } }
}

afterEach(() => { resetSessionRemote() })

describe('0.2.x history compatibility', () => {
  it('opens an 0.2.0-style follow snapshot and pages older history with a fixed cut', async () => {
    let returned = 0
    const frames = [
      { type: 'ready' },
      { type: 'snapshot', cursor: 4, hasMore: true, projections: {}, records: [row(3, 'tool/call', { callId: 'a', name: 'read', arguments: '{}' }), row(4, 'tool/result', { callId: 'a' })] },
      { type: 'never-read' },
    ]
    const follow = vi.fn((_request: unknown, _signal: AbortSignal) => ({
      [Symbol.asyncIterator]() {
        let index = 0
        return {
          next: async () => index < frames.length ? { done: false as const, value: frames[index++] } : { done: true as const, value: undefined },
          return: async () => { returned += 1; return { done: true as const, value: undefined } },
        }
      },
    }))
    const page = vi.fn().mockResolvedValueOnce({
      records: [row(0, 'turn/start'), row(1, 'tool/call', { callId: 'a', name: 'read', arguments: '{}' }), row(2, 'tool/result', { callId: 'a' })],
      hasMore: false,
    })
    const client = { get: () => ({ session: { follow, page } }) }
    const result = await readFlights(client, [{ ...live.agents[0]!, running: true }], signal, vi.fn())
    expect(result.partial).toBe(false)
    expect(follow).toHaveBeenCalledOnce()
    expect(follow.mock.calls[0]?.[0]).toEqual({ address: { kind: 'session', sessionId: 'lead' }, maxMessages: 32 })
    expect(returned).toBe(1)
    expect(page).toHaveBeenCalledOnce()
    expect(page.mock.calls[0]?.[0]).toEqual({
      address: { kind: 'session', sessionId: 'lead' },
      maxMessages: 32, throughSeq: 4, beforeSeq: 3,
    })
    expect(result.records.length).toBeGreaterThan(0)
  })

  it('falls back to a live ring seq as the cut on a page-only host', async () => {
    const page = vi.fn().mockResolvedValueOnce({ ok: true, value: { records: [row(2, 'user/message')], hasMore: false } })
    const agent = { ...live.agents[0]!, recent: [{ seq: 9, time: 1, kind: 'user' as const }] }
    const result = await readFlights({ get: () => ({ session: { page } }) }, [agent], signal, vi.fn())
    expect(result.partial).toBe(false)
    expect(page.mock.calls[0]?.[0]).toMatchObject({ throughSeq: 9 })
  })

  it('does not follow an idle agent on the old lines, avoiding implicit cold activation', async () => {
    const follow = vi.fn()
    const page = vi.fn().mockResolvedValueOnce({ records: [row(2, 'user/message')], hasMore: false })
    const agent = { ...live.agents[0]!, running: false, recent: [{ seq: 9, time: 1, kind: 'user' as const }] }
    const result = await readFlights({ get: () => ({ session: { follow, page } }) }, [agent], signal, vi.fn())
    expect(result.partial).toBe(false)
    expect(follow).not.toHaveBeenCalled()
    expect(page.mock.calls[0]?.[0]).toMatchObject({ throughSeq: 9 })
  })

  it('accepts a plain events page and drops malformed records', async () => {
    const events = vi.fn().mockResolvedValueOnce({
      cursor: 2,
      records: [row(1, 'user/message'), { event: { seq: 'bad', time: 1, type: 'user/message' } }, { event: row(2, 'assistant/message').event }],
      hasMore: false,
    })
    const result = await readFlights({ get: () => ({ session: { events } }) }, live.agents.slice(0, 1), signal, vi.fn())
    expect(result.partial).toBe(false)
    expect(result.records.length).toBeGreaterThan(0)
  })

  it('fails to recent-only when a legacy follow ends without a snapshot', async () => {
    const follow = vi.fn(() => ({
      [Symbol.asyncIterator]: () => ({ next: async () => ({ done: true as const, value: undefined }) }),
    }))
    const result = await readFlights({ get: () => ({ session: { follow, page: vi.fn() } }) }, live.agents.slice(0, 1), signal, vi.fn())
    expect(result.partial).toBe(true)
  })
})

describe('optional remote.session seam', () => {
  type InjectCall = { deps: string[]; callback: (scope: any) => void | (() => void) }
  function captureInjections() {
    const calls: InjectCall[] = []
    const ctx = {
      inject: vi.fn((deps: string[], callback: (scope: any) => void | (() => void)) => {
        calls.push({ deps, callback })
      }),
    }
    return { ctx, calls }
  }

  it('uses the 0.4.0 remote:session key and disposes back to the root fallback', () => {
    const { ctx, calls } = captureInjections()
    const injected = { events: vi.fn() }
    bindSessionRemote(ctx)
    expect(calls.map(call => call.deps)).toEqual([
      ['remote', 'remote:session'],
      ['remote', 'remote.session'],
    ])
    const dispose = calls[0]!.callback({ remote: { session: injected } })
    // A host that normalizes the legacy key runs the second callback too; it
    // must not rebind an already captured namespace.
    calls[1]!.callback({ remote: { session: { events: vi.fn() } } })
    expect(sessionRemoteOf()?.events).toBeTypeOf('function')
    const client = { get: () => ({ session: { page: vi.fn() } }) }
    expect(sessionRemoteOf(client)?.events).toBeTypeOf('function')
    if (typeof dispose === 'function') dispose()
    expect(sessionRemoteOf(client)?.events).toBeUndefined()
    expect(sessionRemoteOf(client)?.page).toBeTypeOf('function')
  })

  it('captures the legacy remote.session key on hosts that never provide the colon key', () => {
    const { ctx, calls } = captureInjections()
    const legacy = { page: vi.fn() }
    bindSessionRemote(ctx)
    const dispose = calls[1]!.callback({ remote: { session: legacy } })
    expect(sessionRemoteOf()?.page).toBeTypeOf('function')
    if (typeof dispose === 'function') dispose()
    expect(sessionRemoteOf()).toBeUndefined()
  })

  it('leaves the root fallback usable when optional injection throws', () => {
    const client = { get: () => ({ session: { events: vi.fn() } }) }
    bindSessionRemote({ inject: () => { throw new Error('no seam') } })
    expect(sessionRemoteOf(client)?.events).toBeTypeOf('function')
  })
})
