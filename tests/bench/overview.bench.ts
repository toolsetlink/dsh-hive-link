import { describe, expect, it } from 'vitest'
import { aggregateHiveOverview, type HiveOverviewDay, type HiveOverviewSession } from '../../src/shared/overview'

/**
 * 10 000 recorded operations (50 sessions × 20 active days × 10 file ops) is the
 * shape the audit used for the overview budget. The ceiling is deliberately
 * loose: the point is to notice a large regression, not to pin a laptop number.
 */
const SESSIONS = 50
const DAYS = 20
const FILES = 10
const BUDGET_MS = 300

function sessionAt(index: number): HiveOverviewSession {
  const days: Record<string, HiveOverviewDay> = {}
  const tools: Record<string, { calls: number; errors: number }> = {}
  const files: Record<string, { reads: number; writes: number }> = {}
  for (let day = 0; day < DAYS; day += 1) {
    const date = new Date(2026, 11, 31 - day)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    const dayFiles: Record<string, { reads: number; writes: number }> = {}
    for (let file = 0; file < FILES; file += 1) dayFiles[`/repo/${index}/src/f${file}.ts`] = { reads: 2, writes: 1 }
    const dayTools: Record<string, { calls: number; errors: number }> = { bash: { calls: 5, errors: 0 }, edit: { calls: 4, errors: 1 } }
    days[key] = {
      inTokens: 900, cacheReadTokens: 120, cacheWriteTokens: 20, reasoningTokens: 30,
      turns: 2, steps: 4, userMessages: 1, assistantMessages: 2,
      outTokens: 500, toolCalls: 9, toolErrors: 1, writeOps: 10,
      tools: dayTools, files: dayFiles,
    }
    tools.bash = { calls: (tools.bash?.calls ?? 0) + 5, errors: 0 }
    for (const [path, stat] of Object.entries(dayFiles)) files[path] = stat
  }
  return {
    id: `s-${index}`, title: `会话 ${index}`, cwd: `/repo/project-${index % 5}`, isWorker: index % 4 === 0,
    createdAt: 1, firstAt: 1, lastAt: Date.now(), days,
  }
}

describe('overview aggregation budget', () => {
  it('aggregates 10 000 operations inside the budget', () => {
    const sessions = Array.from({ length: SESSIONS }, (_, index) => sessionAt(index))
    // warm up once so the measured run excludes JIT noise
    aggregateHiveOverview(sessions, '30d', { now: Date.now(), generatedAt: Date.now(), warming: false, scanned: 0, total: 0, failed: 0, truncated: false, stalledSessions: 0, fullReads: 0 })
    const samples: number[] = []
    for (let run = 0; run < 5; run += 1) {
      const start = performance.now()
      aggregateHiveOverview(sessions, '30d', { now: Date.now(), generatedAt: Date.now(), warming: false, scanned: 0, total: 0, failed: 0, truncated: false, stalledSessions: 0, fullReads: 0 })
      samples.push(performance.now() - start)
    }
    samples.sort((a, b) => a - b)
    const median = samples[Math.floor(samples.length / 2)] ?? 0
    console.info(`overview aggregation median ${median.toFixed(2)} ms over ${sessions.length} sessions`)
    expect(median).toBeLessThan(BUDGET_MS)
  })
})
