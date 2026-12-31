import { describe, expect, it } from 'vitest'
import { hiveStateSchema, hiveViewSchema } from '../src/host/hive'
import { buildFamily } from '../src/client/model'

const t = (key: string) => key

/**
 * Frozen payloads written by 0.6.3. They are intentionally literal: if a future
 * change renames a field or tightens a check, this case must fail instead of
 * silently degrading a persisted session to zeros in the garden.
 */
const FROZEN_COUNTS = {
  inTokens: 1200,
  outTokens: 3400,
  cacheReadTokens: 800,
  cacheWriteTokens: 60,
  reasoningTokens: 40,
  toolCalls: 7,
  toolErrors: 1,
  assistantMessages: 4,
  userMessages: 2,
  steps: 9,
  turns: 3,
  writeOps: 2,
  compactions: 1,
  reclaimedTokens: 320,
}

const FROZEN_STATE = {
  cut: 42,
  firstAt: 1_700_000_000_000,
  lastAt: 1_700_000_600_000,
  counts: FROZEN_COUNTS,
  inFlight: { c9: { callId: 'c9', time: 1_700_000_590_000, tool: 'read', target: 'hive.ts' } },
  recent: [
    { seq: 41, time: 1_700_000_580_000, kind: 'tool-start', tool: 'read', target: 'hive.ts', callId: 'c9' },
    { seq: 42, time: 1_700_000_590_000, kind: 'assistant', outTokens: 120, inTokens: 40 },
  ],
  contextWindow: 128_000,
  pressureTokens: 5_000,
  model: 'deepseek-chat',
  files: [{ path: '/repo/src/shared/hive.ts', name: 'hive.ts', reads: 3, writes: 1, lastAt: 1_700_000_590_000 }],
  messages: [{ seq: 40, time: 1_700_000_570_000, to: 'worker-a', text: 'check the comb' }],
}

const FROZEN_VIEW = {
  v: 2,
  cut: FROZEN_STATE.cut,
  firstAt: FROZEN_STATE.firstAt,
  lastAt: FROZEN_STATE.lastAt,
  counts: FROZEN_COUNTS,
  open: [{ callId: 'c9', time: 1_700_000_590_000, tool: 'read', target: 'hive.ts' }],
  recent: FROZEN_STATE.recent,
  contextWindow: FROZEN_STATE.contextWindow,
  pressureTokens: FROZEN_STATE.pressureTokens,
  model: FROZEN_STATE.model,
  files: FROZEN_STATE.files,
  messages: FROZEN_STATE.messages,
}

describe('projection compatibility fixtures', () => {
  it('reads a frozen v2 state back unchanged', () => {
    expect(hiveStateSchema.parse(FROZEN_STATE)).toEqual(FROZEN_STATE)
    expect(hiveStateSchema.parse(JSON.parse(JSON.stringify(FROZEN_STATE)))).toEqual(FROZEN_STATE)
  })

  it('reads a frozen v2 view into the family the garden renders', () => {
    const view = hiveViewSchema.parse(JSON.parse(JSON.stringify(FROZEN_VIEW)))
    const family = buildFamily({ byId: { lead: { id: 'lead', projectionValues: { hive: view } } } }, 'lead', t)
    expect(family.agents).toHaveLength(1)
    expect(family.totals).toMatchObject({ outTokens: 3400, toolCalls: 7, toolErrors: 1, compactions: 1 })
    expect(family.agents[0]?.recent).toHaveLength(2)
  })

  it('keeps unknown fields instead of dropping them (zod passthrough parity)', () => {
    const state = { ...FROZEN_STATE, futureKey: 'keep-me', nested: { a: 1 } }
    const parsed = hiveStateSchema.parse(state)
    expect(parsed).toBe(state)
    expect((parsed as unknown as Record<string, unknown>).futureKey).toBe('keep-me')

    const view = { ...FROZEN_VIEW, futureKey: { a: 1 } }
    expect(hiveViewSchema.parse(view)).toBe(view)
  })

  it('accepts optional fields being absent', () => {
    const minimal = { cut: 0, counts: FROZEN_COUNTS, inFlight: {}, recent: [], files: [], messages: [] }
    expect(hiveStateSchema.parse(minimal)).toBe(minimal)
  })

  it('rejects enum and array-element values outside the contract', () => {
    const badStatus = { ...FROZEN_STATE, recent: [{ seq: 1, time: 1, kind: 'team-task', status: 'archived' }] }
    expect(() => hiveStateSchema.parse(badStatus)).toThrow(TypeError)
    const badFileOp = { ...FROZEN_VIEW, recent: [{ seq: 1, time: 1, kind: 'tool-start', fileOp: 'rename' }] }
    expect(() => hiveViewSchema.parse(badFileOp)).toThrow(TypeError)
    const badSeq = { ...FROZEN_VIEW, recent: [{ seq: -1, time: 1, kind: 'assistant' }] }
    expect(() => hiveViewSchema.parse(badSeq)).toThrow(TypeError)
  })

  it('passes unknown view versions through so T1 can downgrade them', () => {
    expect(hiveViewSchema.parse({ ...FROZEN_VIEW, v: 1 }).v).toBe(1)
    expect(hiveViewSchema.parse({ ...FROZEN_VIEW, v: 99 }).v).toBe(99)
  })
})
