import { overviewDayKey } from './summarize'
import type { HiveOverviewDay, OverviewRange } from './types'

export function dayKeysForRange(range: OverviewRange, now: number): string[] {
  if (range === 'all') return []
  const count = range === '7d' ? 7 : 30
  const end = new Date(now)
  const keys: string[] = []
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    keys.push(overviewDayKey(new Date(end.getFullYear(), end.getMonth(), end.getDate() - offset).getTime()))
  }
  return keys
}

export function heatKeys(now: number): string[] {
  const end = new Date(now)
  const keys: string[] = []
  for (let offset = 55; offset >= 0; offset -= 1) {
    keys.push(overviewDayKey(new Date(end.getFullYear(), end.getMonth(), end.getDate() - offset).getTime()))
  }
  return keys
}

/** Same-length period immediately before the selected range; empty for `all`. */
export function previousDayKeys(range: OverviewRange, now: number): string[] {
  if (range === 'all') return []
  const count = range === '7d' ? 7 : 30
  const end = new Date(now)
  const keys: string[] = []
  for (let offset = count * 2 - 1; offset >= count; offset -= 1) {
    keys.push(overviewDayKey(new Date(end.getFullYear(), end.getMonth(), end.getDate() - offset).getTime()))
  }
  return keys
}

export interface DayAccumulator {
  outTokens: number
  inTokens: number
  toolCalls: number
  toolErrors: number
  hives: number
  workers: number
  active: boolean
}

export function emptyAccumulator(): DayAccumulator {
  return { outTokens: 0, inTokens: 0, toolCalls: 0, toolErrors: 0, hives: 0, workers: 0, active: false }
}

export function addDay(acc: DayAccumulator, day: HiveOverviewDay): void {
  acc.outTokens += day.outTokens
  acc.inTokens += day.inTokens
  acc.toolCalls += day.toolCalls
  acc.toolErrors += day.toolErrors
  if (day.outTokens > 0 || day.inTokens > 0 || day.toolCalls > 0 || day.turns > 0 || day.assistantMessages > 0 || day.userMessages > 0) {
    acc.active = true
  }
}

export function hasActivity(day: HiveOverviewDay): boolean {
  return day.outTokens > 0 || day.inTokens > 0 || day.toolCalls > 0 || day.turns > 0 || day.assistantMessages > 0 || day.userMessages > 0
}
