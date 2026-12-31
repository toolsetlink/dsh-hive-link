import { basenameOf } from '../value'
import {
  addDay, dayKeysForRange, emptyAccumulator, hasActivity, heatKeys, previousDayKeys, type DayAccumulator,
} from './calendar'
import {
  HONEY_PER_JAR,
  OVERVIEW_SCHEMA_VERSION,
  type HiveOverviewDayPoint,
  type HiveOverviewFileCount,
  type HiveOverviewFileRank,
  type HiveOverviewHeatCell,
  type HiveOverviewHive,
  type HiveOverviewMonthPoint,
  type HiveOverviewProject,
  type HiveOverviewResult,
  type HiveOverviewSession,
  type HiveOverviewSnapshotMeta,
  type HiveOverviewToolCount,
  type HiveOverviewToolRank,
  type HiveOverviewTopN,
  type HiveOverviewTotals,
  type OverviewRange,
} from './types'

export const TOOL_TOP_LIMIT = 8
export const FILE_TOP_LIMIT = 6
export const PROJECT_TOP_LIMIT = 5
export const HIVE_TOP_LIMIT = 12
export const HEATMAP_WEEKS = 8
/**
 * Cap for the expandable rankings. The payload carries enough rows for「查看全部」
 * without turning a large workspace into a megabyte: beyond this the card says
 * how many rows exist but keeps the first slice.
 */
export const EXPAND_TOP_LIMIT = 200

function normalizedRange(value: unknown): OverviewRange {
  return value === '7d' || value === '30d' || value === 'all' ? value : '30d'
}

export function normalizeOverviewRange(value: unknown): OverviewRange {
  return normalizedRange(value)
}

function emptyTotals(): HiveOverviewTotals {
  return {
    hives: 0, workers: 0, sessions: 0, outTokens: 0, inTokens: 0,
    cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: 0, honeyJars: 0,
    cacheHitRate: 0, toolCalls: 0, toolErrors: 0, toolSuccessRate: 100,
    filesTouched: 0, writeOps: 0, turns: 0, steps: 0, activeDays: 0,
  }
}

function finalizeTotals(totals: HiveOverviewTotals, filesTouched: number, activeDays: number): HiveOverviewTotals {
  totals.honeyJars = Math.floor(totals.outTokens / HONEY_PER_JAR)
  const cacheDenominator = totals.inTokens + totals.cacheReadTokens + totals.cacheWriteTokens
  totals.cacheHitRate = cacheDenominator > 0 ? totals.cacheReadTokens / cacheDenominator * 100 : 0
  totals.toolSuccessRate = totals.toolCalls > 0
    ? Math.max(0, Math.min(100, (totals.toolCalls - totals.toolErrors) / totals.toolCalls * 100))
    : 100
  totals.filesTouched = filesTouched
  totals.activeDays = activeDays
  return totals
}

/**
 * Aggregate the already-bucketed session summaries into the overview payload.
 * The range filters by each event's local calendar day; heatmap always covers
 * the last eight weeks so it remains useful while another range is selected.
 *
 * The workspace filter runs here, on the in-memory buckets, so switching it
 * never re-reads a session log.
 */
export function aggregateHiveOverview(
  sessions: readonly HiveOverviewSession[],
  rangeInput: OverviewRange,
  meta: HiveOverviewSnapshotMeta,
): HiveOverviewResult {
  const range = normalizedRange(rangeInput)
  const filters = meta.filters ?? {}
  const fixedDays = dayKeysForRange(range, meta.now)
  const startKey = fixedDays[0]
  const prevKeys = previousDayKeys(range, meta.now)
  const prevSet = new Set(prevKeys)
  const selected = new Map<string, DayAccumulator>()
  for (const key of fixedDays) selected.set(key, emptyAccumulator())
  const months = new Map<string, { month: string; outTokens: number; toolCalls: number; hives: number }>()
  const monthSessions = new Map<string, Set<string>>()
  const heats = new Map<string, DayAccumulator>()
  const heatDays = heatKeys(meta.now)
  for (const key of heatDays) heats.set(key, emptyAccumulator())
  const globalTools = new Map<string, HiveOverviewToolCount>()
  const globalFiles = new Map<string, HiveOverviewFileCount>()
  const projects = new Map<string, HiveOverviewProject>()
  const hives: HiveOverviewHive[] = []
  const workerHives: HiveOverviewHive[] = []
  const totals = emptyTotals()
  const prevTotals = emptyTotals()
  const prevFiles = new Set<string>()
  const prevActiveDays = new Set<string>()
  let lastActivityAt = 0

  for (const session of sessions) {
    if (filters.cwd !== undefined && (session.cwd ?? '') !== filters.cwd) continue
    let sessionActive = false
    let sessionPrevActive = false
    let sOut = 0
    let sIn = 0
    let sTools = 0
    let sErrors = 0
    let sTurns = 0
    let sCacheRead = 0
    let sCacheWrite = 0
    let sReasoning = 0
    const sToolCalls = new Map<string, number>()
    const sFiles = new Map<string, HiveOverviewFileCount>()

    for (const [date, day] of Object.entries(session.days)) {
      if (!hasActivity(day)) continue
      if (prevSet.has(date)) {
        sessionPrevActive = true
        prevActiveDays.add(date)
        prevTotals.outTokens += day.outTokens
        prevTotals.inTokens += day.inTokens
        prevTotals.cacheReadTokens += day.cacheReadTokens
        prevTotals.cacheWriteTokens += day.cacheWriteTokens
        prevTotals.reasoningTokens += day.reasoningTokens
        prevTotals.toolCalls += day.toolCalls
        prevTotals.toolErrors += day.toolErrors
        prevTotals.writeOps += day.writeOps
        prevTotals.turns += day.turns
        prevTotals.steps += day.steps
        for (const path of Object.keys(day.files)) prevFiles.add(path)
      }
      const inRange = startKey === undefined ? true : date >= startKey
      const heat = heats.get(date)
      if (heat !== undefined) {
        addDay(heat, day)
        heat.hives += 1
        if (session.isWorker) heat.workers += 1
      }
      if (!inRange) continue
      sessionActive = true
      const acc = selected.get(date) ?? emptyAccumulator()
      if (!selected.has(date)) selected.set(date, acc)
      addDay(acc, day)
      acc.hives += 1
      if (session.isWorker) acc.workers += 1
      const monthKey = date.slice(0, 7)
      const month = months.get(monthKey) ?? { month: monthKey, outTokens: 0, toolCalls: 0, hives: 0 }
      month.outTokens += day.outTokens
      month.toolCalls += day.toolCalls
      months.set(monthKey, month)
      const monthIds = monthSessions.get(monthKey) ?? new Set<string>()
      monthIds.add(session.id)
      monthSessions.set(monthKey, monthIds)
      sOut += day.outTokens
      sIn += day.inTokens
      sCacheRead += day.cacheReadTokens
      sCacheWrite += day.cacheWriteTokens
      sReasoning += day.reasoningTokens
      sTools += day.toolCalls
      sErrors += day.toolErrors
      sTurns += day.turns
      totals.outTokens += day.outTokens
      totals.inTokens += day.inTokens
      totals.cacheReadTokens += day.cacheReadTokens
      totals.cacheWriteTokens += day.cacheWriteTokens
      totals.reasoningTokens += day.reasoningTokens
      totals.toolCalls += day.toolCalls
      totals.toolErrors += day.toolErrors
      totals.writeOps += day.writeOps
      totals.turns += day.turns
      totals.steps += day.steps
      for (const [name, stat] of Object.entries(day.tools)) {
        const entry = globalTools.get(name) ?? { calls: 0, errors: 0 }
        entry.calls += stat.calls
        entry.errors += stat.errors
        globalTools.set(name, entry)
        sToolCalls.set(name, (sToolCalls.get(name) ?? 0) + stat.calls)
      }
      for (const [path, stat] of Object.entries(day.files)) {
        const entry = globalFiles.get(path) ?? { reads: 0, writes: 0 }
        entry.reads += stat.reads
        entry.writes += stat.writes
        globalFiles.set(path, entry)
        const file = sFiles.get(path) ?? { reads: 0, writes: 0 }
        file.reads += stat.reads
        file.writes += stat.writes
        sFiles.set(path, file)
      }
    }
    if (sessionPrevActive) {
      prevTotals.sessions += 1
      if (session.isWorker) prevTotals.workers += 1
      else prevTotals.hives += 1
    }
    if (!sessionActive) continue
    if (session.isWorker) totals.workers += 1
    else totals.hives += 1
    totals.sessions += 1
    lastActivityAt = Math.max(lastActivityAt, session.lastAt)
    const cwd = session.cwd ?? ''
    const project = projects.get(cwd) ?? {
      cwd, label: cwd === '' ? '' : basenameOf(cwd), hives: 0, workers: 0, outTokens: 0, toolCalls: 0,
    }
    if (session.isWorker) project.workers += 1
    else project.hives += 1
    project.outTokens += sOut
    project.toolCalls += sTools
    projects.set(cwd, project)

    const rankedFile = [...sFiles.entries()].sort((a, b) => {
      const sa = a[1].reads + a[1].writes * 2
      const sb = b[1].reads + b[1].writes * 2
      return sb - sa || b[1].reads - a[1].reads
    })[0]
    const rankedTool = [...sToolCalls.entries()].sort((a, b) => b[1] - a[1])[0]
    const hive: HiveOverviewHive = {
      id: session.id,
      title: session.title ?? '',
      ...(session.cwd === undefined ? {} : { cwd: session.cwd }),
      isWorker: session.isWorker,
      createdAt: session.createdAt,
      updatedAt: session.lastAt,
      outTokens: sOut,
      inTokens: sIn,
      honeyJars: Math.floor(sOut / HONEY_PER_JAR),
      toolCalls: sTools,
      toolErrors: sErrors,
      turns: sTurns,
      ...(rankedFile === undefined ? {} : { topFile: rankedFile[0] }),
      ...(rankedTool === undefined ? {} : { topTool: rankedTool[0] }),
    }
    if (session.isWorker) workerHives.push(hive)
    else hives.push(hive)
  }

  finalizeTotals(totals, globalFiles.size, [...selected.values()].filter(day => day.active).length)

  const dayPoints: HiveOverviewDayPoint[] = [...selected.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, day]) => ({
      date,
      outTokens: day.outTokens,
      inTokens: day.inTokens,
      toolCalls: day.toolCalls,
      toolErrors: day.toolErrors,
      hives: day.hives,
      workers: day.workers,
    }))

  const monthPoints: HiveOverviewMonthPoint[] = [...months.entries()]
    .map(([key, month]) => ({ ...month, hives: monthSessions.get(key)?.size ?? 0 }))
    .sort((a, b) => a.month.localeCompare(b.month))

  const heatmap: HiveOverviewHeatCell[] = [...heats.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, day]) => ({ date, outTokens: day.outTokens, toolCalls: day.toolCalls, hives: day.hives }))

  const toolRanking = [...globalTools.entries()]
    .sort((a, b) => b[1].calls - a[1].calls || a[0].localeCompare(b[0]))
  const tools: HiveOverviewToolRank[] = toolRanking
    .slice(0, EXPAND_TOP_LIMIT)
    .map(([name, stat]) => ({
      name,
      calls: stat.calls,
      errors: stat.errors,
      share: totals.toolCalls > 0 ? stat.calls / totals.toolCalls : 0,
    }))

  const fileRanking: HiveOverviewFileRank[] = [...globalFiles.entries()]
    .map(([path, stat]) => ({
      path,
      name: basenameOf(path),
      reads: stat.reads,
      writes: stat.writes,
      score: stat.reads + stat.writes * 2,
    }))
    .sort((a, b) => b.score - a.score || b.writes - a.writes || a.path.localeCompare(b.path))
  const files = fileRanking.slice(0, EXPAND_TOP_LIMIT)

  const projectRanking = [...projects.values()]
    .sort((a, b) => b.outTokens - a.outTokens || b.hives - a.hives || a.label.localeCompare(b.label))
  const projectList = projectRanking.slice(0, EXPAND_TOP_LIMIT)

  const recently = (list: HiveOverviewHive[]): HiveOverviewHive[] =>
    list.sort((a, b) => b.updatedAt - a.updatedAt || b.outTokens - a.outTokens)
  recently(hives)
  recently(workerHives)

  const topN: HiveOverviewTopN = {
    tools: { shown: TOOL_TOP_LIMIT, total: toolRanking.length },
    files: { shown: FILE_TOP_LIMIT, total: fileRanking.length },
    projects: { shown: PROJECT_TOP_LIMIT, total: projectRanking.length },
    hives: { shown: HIVE_TOP_LIMIT, total: hives.length },
  }
  const heatStart = heatDays[0]
  const heatEnd = heatDays[heatDays.length - 1]
  const prev = prevKeys.length > 0 && prevActiveDays.size > 0
    ? finalizeTotals(prevTotals, prevFiles.size, prevActiveDays.size)
    : undefined
  const compareRange = prevKeys.length > 0
    ? { from: prevKeys[0] as string, to: prevKeys[prevKeys.length - 1] as string }
    : undefined

  return {
    range,
    generatedAt: meta.generatedAt,
    warming: meta.warming,
    scanned: meta.scanned,
    total: meta.total,
    failed: meta.failed,
    truncated: meta.truncated,
    stalledSessions: meta.stalledSessions,
    fullReads: meta.fullReads,
    ...(meta.lastError === undefined ? {} : { lastError: meta.lastError }),
    lastActivityAt,
    totals,
    ...(prev === undefined ? {} : { prevTotals: prev }),
    ...(compareRange === undefined ? {} : { compareRange }),
    ...(filters.cwd === undefined ? {} : { filters }),
    topN,
    ...(heatStart === undefined || heatEnd === undefined
      ? {}
      : { heatmapMeta: { weeks: HEATMAP_WEEKS, start: heatStart, end: heatEnd } }),
    schemaVersion: OVERVIEW_SCHEMA_VERSION,
    days: dayPoints,
    months: monthPoints,
    heatmap,
    tools,
    files,
    projects: projectList,
    hives: hives.slice(0, EXPAND_TOP_LIMIT),
    workerHives: workerHives.slice(0, EXPAND_TOP_LIMIT),
  }
}
