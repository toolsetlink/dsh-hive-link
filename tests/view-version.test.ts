import { describe, expect, it } from 'vitest'
import { buildFamily, replayKeyOf } from '../src/client/model'
import { SUPPORTED_VIEW_VERSIONS, isSupportedViewVersion } from '../src/shared/hive'

const t = (key: string) => key

function familyWith(hive: Record<string, unknown>) {
  return buildFamily({ byId: { lead: { id: 'lead', projectionValues: { hive } } } }, 'lead', t)
}

describe('projection view version contract', () => {
  it('accepts the shipped version without any notice', () => {
    const family = familyWith({ v: 2, counts: {} })
    expect(family.viewVersion).toBe(2)
    expect(isSupportedViewVersion(family.viewVersion)).toBe(true)
    expect(SUPPORTED_VIEW_VERSIONS).toContain(2)
  })

  it('flags older and newer payloads without throwing', () => {
    expect(familyWith({ v: 1, counts: {} }).viewVersion).toBe(1)
    expect(isSupportedViewVersion(1)).toBe(false)
    expect(familyWith({ v: 99, counts: {} }).viewVersion).toBe(99)
    expect(isSupportedViewVersion(99)).toBe(false)
  })

  it('stays quiet when the host wrote no version at all', () => {
    const family = familyWith({ counts: {} })
    expect(family.viewVersion).toBeUndefined()
    expect(isSupportedViewVersion(undefined)).toBe(false)
  })
})

describe('replay memo key', () => {
  const agent = (id: string, seq: number, running: boolean) => ({
    ...familyWith({ v: 2 }).agents[0]!,
    id,
    running,
    recent: [{ seq, time: seq, kind: 'assistant' as const }],
  })

  it('stays stable while nothing the replay reads changes', () => {
    const first = replayKeyOf([agent('a', 3, false), agent('b', 7, true)])
    const second = replayKeyOf([agent('a', 3, false), agent('b', 7, true)])
    expect(second).toBe(first)
  })

  it('changes when the last event or the running flag changes', () => {
    const base = replayKeyOf([agent('a', 3, false)])
    expect(replayKeyOf([agent('a', 4, false)])).not.toBe(base)
    expect(replayKeyOf([agent('a', 3, true)])).not.toBe(base)
  })
})
