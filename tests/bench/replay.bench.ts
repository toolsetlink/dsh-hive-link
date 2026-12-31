import { describe, expect, it } from 'vitest'
import { buildFamily, type SwarmSnapshot } from '../../src/client/model'
import { makeReplay } from '../../src/client/replay'
import type { HiveEvent } from '../../src/shared/hive'

const t = (key: string) => key

/** 13 members, 1 500 events each: the “many agents, long session” shape from the audit. */
const MEMBERS = 13
const EVENTS_PER_MEMBER = 1500

function liveOf(): SwarmSnapshot {
  const byId: Record<string, unknown> = { lead: { id: 'lead', projectionValues: { hive: { counts: { outTokens: 1 } } } } }
  for (let i = 1; i < MEMBERS; i += 1) {
    byId[`bee-${i}`] = { id: `bee-${i}`, origin: 'subagent', parentId: 'lead', projectionValues: { hive: { cut: 1 } } }
  }
  return {
    ...buildFamily({ byId }, 'lead', t),
    phase: 'idle', combo: 0, comboAt: 0, bestCombo: 0, peakAgents: MEMBERS, observed: true, broadcasts: [], eventTimes: [],
  }
}

function recordsOf(): { id: string; event: HiveEvent }[] {
  const ids = ['lead', ...Array.from({ length: MEMBERS - 1 }, (_, index) => `bee-${index + 1}`)]
  const records: { id: string; event: HiveEvent }[] = []
  for (let round = 0; round < EVENTS_PER_MEMBER; round += 1) {
    for (const id of ids) {
      const seq = round * ids.length + ids.indexOf(id)
      const time = 1_700_000_000_000 + seq * 50
      records.push({
        id,
        event: { seq, time, kind: 'assistant', outTokens: 40, inTokens: 10 },
      })
    }
  }
  return records
}

describe('replay hot path', () => {
  it('builds a 19 500-beat timeline inside the budget', () => {
    const live = liveOf()
    const records = recordsOf()
    expect(records).toHaveLength(MEMBERS * EVENTS_PER_MEMBER)

    const runs: number[] = []
    let replay: ReturnType<typeof makeReplay> | undefined
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const started = performance.now()
      replay = makeReplay(live, records, t)
      runs.push(performance.now() - started)
    }
    const median = [...runs].sort((a, b) => a - b)[1]
    console.log(`makeReplay 19 500 beats: median ${median.toFixed(1)} ms (runs ${runs.map(run => run.toFixed(1)).join(' / ')})`)
    expect(replay?.length).toBe(MEMBERS * EVENTS_PER_MEMBER)
    expect(median).toBeLessThan(40)
    // Seeking to the end replays every beat once, then stops at the live state.
    const final = replay?.frame(replay.duration)
    expect(final?.observed).toBe(true)
    expect(final?.agents).toHaveLength(MEMBERS)
  })
})
