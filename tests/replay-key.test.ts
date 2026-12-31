import { describe, expect, it } from 'vitest'
import { replayKeyOf, type HiveAgentView } from '../src/client/model'
import type { HiveEvent } from '../src/shared/hive'

function agentsOf(seq = 0, running = false): HiveAgentView[] {
  const event = (value: number): HiveEvent => ({ seq: value, time: value, kind: 'assistant' })
  return [
    { id: 'lead', running, recent: seq === 0 ? [] : [event(seq)] },
    { id: 'bee', running: false, recent: [] },
  ] as unknown as HiveAgentView[]
}

describe('Replay memo key (T2)', () => {
  it('ignores fields the timeline does not depend on', () => {
    expect(replayKeyOf(agentsOf())).toBe('lead:0:0|bee:0:0')
  })

  it('changes as soon as a member gets a new event or toggles running', () => {
    expect(replayKeyOf(agentsOf(9))).not.toBe(replayKeyOf(agentsOf()))
    expect(replayKeyOf(agentsOf(0, true))).not.toBe(replayKeyOf(agentsOf()))
  })
})
