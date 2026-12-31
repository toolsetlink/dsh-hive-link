import { describe, expect, it } from 'vitest'
import { buildFamily } from '../src/client/model'
import { replayKeyOf } from '../src/client/model'
import type { HiveEvent } from '../src/shared/hive'

const t = (key: string) => key

function family(eventSeq = 1) {
  const byId = {
    lead: { id: 'lead', projectionValues: { hive: { counts: { outTokens: 1 } } } },
    bee: {
      id: 'bee', origin: 'subagent', parentId: 'lead',
      projectionValues: { hive: { counts: { outTokens: 1 }, recent: [{ seq: eventSeq, time: 1, kind: 'assistant' as const } as HiveEvent] } },
    },
  }
  return buildFamily(byId, 'lead', t)
}

describe('Replay memo key (T2)', () => {
  it('stays identical when only live counters or titles change', () => {
    const base = family()
    const next = { ...base, title: '别的标题', phase: 'victory', combo: 3, lastAt: base.lastAt + 1000 }
    expect(replayKeyOf(next.agents)).toBe(replayKeyOf(base.agents))
  })

  it('changes as soon as a member gets a new event or toggles running', () => {
    const base = family(1)
    expect(replayKeyOf(family(2).agents)).not.toBe(replayKeyOf(base.agents))
    const running = base.agents.map(agent => agent.id === 'bee' ? { ...agent, running: !agent.running } : agent)
    expect(replayKeyOf(running)).not.toBe(replayKeyOf(base.agents))
  })
})
