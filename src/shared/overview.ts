import { filePathOf, isReadTool, isWriteTool } from './fold'

export type OverviewRange = '7d' | '30d' | 'all'

export const OVERVIEW_RANGES: readonly OverviewRange[] = ['7d', '30d', 'all']
export const HONEY_PER_JAR = 10000

export interface HiveOverviewToolCount {
  calls: number
  errors: number
}

export interface HiveOverviewFileCount {
  reads: number
  writes: number
}

export interface HiveOverviewDay {
  inTokens: number
  outTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  reasoningTokens: number
  turns: number
  steps: number
  userMessages: number
  assistantMessages: number
  toolCalls: number
  toolErrors: number
  writeOps: number
  tools: Record<string, HiveOverviewToolCount>
  files: Record<string, HiveOverviewFileCount>
}

export interface HiveOverviewSession {
  id: string
  title?: string
  cwd?: string
  parentSession?: string
  origin?: string
  agentPreset?: string
  isWorker: boolean
  createdAt: number
  firstAt: number
  lastAt: number
  days: Record<string, HiveOverviewDay>
}

export interface HiveOverviewSessionHeader {
  id: string
  title?: string
  cwd?: string
  parentSession?: string
  origin?: string
  agentPreset?: string
  createdAt: number
}

export interface HiveOverviewTotals {
  hives: number
  workers: number
  sessions: number
  outTokens: number
  inTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  reasoningTokens: number
  honeyJars: number
  cacheHitRate: number
  toolCalls: number
  toolErrors: number
  toolSuccessRate: number
  filesTouched: number
  writeOps: number
  turns: number
  steps: number
  activeDays: number
}

export interface HiveOverviewDayPoint {
  date: string
  outTokens: number
  inTokens: number
  toolCalls: number
  toolErrors: number
  hives: number
  workers: number
}

export interface HiveOverviewMonthPoint {
  month: string
  outTokens: number
  toolCalls: number
  hives: number
}

export interface HiveOverviewHeatCell {
  date: string
  outTokens: number
  toolCalls: number
  hives: number
}

export interface HiveOverviewToolRank extends HiveOverviewToolCount {
  name: string
  share: number
}

export interface HiveOverviewFileRank extends HiveOverviewFileCount {
  path: string
  name: string
  score: number
}

export interface HiveOverviewProject {
  cwd: string
  label: string
  hives: number
  workers: number
  outTokens: number
  toolCalls: number
}

export interface HiveOverviewHive {
  id: string
  title: string
  cwd?: string
  isWorker: boolean
  createdAt: number
  updatedAt: number
  outTokens: number
  inTokens: number
  honeyJars: number
  toolCalls: number
  toolErrors: number
  turns: number
  topFile?: string
  topTool?: string
}

export interface HiveOverviewResult {
  range: OverviewRange
  generatedAt: number
  warming: boolean
  scanned: number
  total: number
  failed: number
  truncated: boolean
  lastError?: string
  lastActivityAt: number
  totals: HiveOverviewTotals
  days: HiveOverviewDayPoint[]
  months: HiveOverviewMonthPoint[]
  heatmap: HiveOverviewHeatCell[]
  tools: HiveOverviewToolRank[]
  files: HiveOverviewFileRank[]
  projects: HiveOverviewProject[]
  hives: HiveOverviewHive[]
}

export interface HiveOverviewSnapshotMeta {
  now: number
  generatedAt: number
  warming: boolean
  scanned: number
  total: number
  failed: number
  truncated: boolean
  lastError?: string
}

function recordOf(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function textOf(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined
}

function numOf(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

function intOf(value: unknown): number {
  return Math.max(0, Math.round(numOf(value) ?? 0))
}

function clip(value: string, max: number): string {
  const flat = value.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

function basenameOf(value: string): string {
  const flat = value.replace(/\\/g, '/').replace(/\/+$/, '')
  const name = flat.slice(flat.lastIndexOf('/') + 1)
  return name === '' ? flat || value : name
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function overviewDayKey(time: number): string {
  const date = new Date(time)
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function emptyDay(): HiveOverviewDay {
  return {
    inTokens: 0, outTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: 0,
    turns: 0, steps: 0, userMessages: 0, assistantMessages: 0, toolCalls: 0, toolErrors: 0, writeOps: 0,
    tools: {}, files: {},
  }
}

function dayOf(days: Record<string, HiveOverviewDay>, time: number): HiveOverviewDay {
  const key = overviewDayKey(time)
  return days[key] ?? (days[key] = emptyDay())
}

function toolCountOf(day: HiveOverviewDay, tool: string): HiveOverviewToolCount {
  return day.tools[tool] ?? (day.tools[tool] = { calls: 0, errors: 0 })
}

function fileCountOf(day: HiveOverviewDay, path: string): HiveOverviewFileCount {
  return day.files[path] ?? (day.files[path] = { reads: 0, writes: 0 })
}

function parsedArgs(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'string' || value.trim() === '') return null
  try {
    return recordOf(JSON.parse(value))
  } catch {
    return null
  }
}

/**
 * Build the compact, time-bucketed view used by the global hive overview from
 * one session's persisted events. It never stores message bodies or tool args.
 */
export function summarizeHiveSession(
  header: HiveOverviewSessionHeader,
  inheritedEventCount: number,
  events: readonly unknown[],
): HiveOverviewSession | null {
  const cut = Number.isFinite(inheritedEventCount) && inheritedEventCount > 0 ? Math.floor(inheritedEventCount) : 0
  const days: Record<string, HiveOverviewDay> = {}
  const openCalls = new Map<string, string>()
  let title = header.title
  let firstAt = Number.POSITIVE_INFINITY
  let lastAt = header.createdAt

  for (const raw of events) {
    const event = recordOf(raw)
    if (event === null) continue
    const seq = numOf(event.seq)
    const time = numOf(event.time)
    const type = textOf(event.type)
    if (time === undefined || type === undefined) continue
    if (seq !== undefined && seq < cut) continue
    const data = recordOf(event.data) ?? {}
    firstAt = Math.min(firstAt, time)
    lastAt = Math.max(lastAt, time)

    switch (type) {
      case 'session/title': {
        const next = textOf(data.title)
        if (next !== undefined) title = next
        break
      }
      case 'turn/start': {
        dayOf(days, time).turns += 1
        break
      }
      case 'step/start': {
        dayOf(days, time).steps += 1
        break
      }
      case 'user/message': {
        dayOf(days, time).userMessages += 1
        break
      }
      case 'assistant/message': {
        const day = dayOf(days, time)
        const usage = recordOf(data.usage) ?? {}
        day.assistantMessages += 1
        day.inTokens += intOf(usage.inputTokens)
        day.outTokens += intOf(usage.outputTokens)
        day.cacheReadTokens += intOf(usage.cacheReadTokens)
        day.cacheWriteTokens += intOf(usage.cacheWriteTokens)
        day.reasoningTokens += intOf(usage.reasoningTokens)
        break
      }
      case 'tool/call': {
        const day = dayOf(days, time)
        const tool = clip(textOf(data.name) ?? 'tool', 48)
        const callId = textOf(data.callId) ?? `seq-${seq ?? 0}`
        openCalls.set(callId, tool)
        day.toolCalls += 1
        toolCountOf(day, tool).calls += 1
        if (isWriteTool(tool)) day.writeOps += 1
        const args = parsedArgs(data.arguments)
        const filePath = args === null ? undefined : filePathOf(args)
        const fileOp = filePath === undefined ? undefined : isWriteTool(tool) ? 'write' : isReadTool(tool) ? 'read' : undefined
        if (filePath !== undefined && fileOp !== undefined) {
          const file = fileCountOf(day, filePath)
          if (fileOp === 'write') file.writes += 1
          else file.reads += 1
        }
        break
      }
      case 'tool/result': {
        const message = recordOf(data.message) ?? {}
        const callId = textOf(message.toolCallId) ?? textOf(data.callId) ?? `seq-${seq ?? 0}`
        const tool = openCalls.get(callId) ?? 'tool'
        if (data.error !== undefined || message.isError === true) {
          const day = dayOf(days, time)
          day.toolErrors += 1
          toolCountOf(day, tool).errors += 1
        }
        openCalls.delete(callId)
        break
      }
      default:
        break
    }
  }

  if (Object.keys(days).length === 0) return null
  const parentSession = textOf(header.parentSession)
  const origin = textOf(header.origin)
  return {
    id: header.id,
    ...(title === undefined ? {} : { title }),
    ...(textOf(header.cwd) === undefined ? {} : { cwd: textOf(header.cwd) }),
    ...(parentSession === undefined ? {} : { parentSession }),
    ...(origin === undefined ? {} : { origin }),
    ...(textOf(header.agentPreset) === undefined ? {} : { agentPreset: textOf(header.agentPreset) }),
    isWorker: origin === 'subagent' || (parentSession !== undefined && origin === undefined),
    createdAt: header.createdAt,
    firstAt: Number.isFinite(firstAt) ? firstAt : header.createdAt,
    lastAt,
    days,
  }
}

function dayKeysForRange(range: OverviewRange, now: number): string[] {
  if (range === 'all') return []
  const count = range === '7d' ? 7 : 30
  const end = new Date(now)
  const keys: string[] = []
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    keys.push(overviewDayKey(new Date(end.getFullYear(), end.getMonth(), end.getDate() - offset).getTime()))
  }
  return keys
}

function heatKeys(now: number): string[] {
  const end = new Date(now)
  const keys: string[] = []
  for (let offset = 55; offset >= 0; offset -= 1) {
    keys.push(overviewDayKey(new Date(end.getFullYear(), end.getMonth(), end.getDate() - offset).getTime()))
  }
  return keys
}

interface DayAccumulator {
  outTokens: number
  inTokens: number
  toolCalls: number
  toolErrors: number
  hives: number
  workers: number
  active: boolean
}

function emptyAccumulator(): DayAccumulator {
  return { outTokens: 0, inTokens: 0, toolCalls: 0, toolErrors: 0, hives: 0, workers: 0, active: false }
}

function addDay(acc: DayAccumulator, day: HiveOverviewDay): void {
  acc.outTokens += day.outTokens
  acc.inTokens += day.inTokens
  acc.toolCalls += day.toolCalls
  acc.toolErrors += day.toolErrors
  if (day.outTokens > 0 || day.inTokens > 0 || day.toolCalls > 0 || day.turns > 0 || day.assistantMessages > 0 || day.userMessages > 0) {
    acc.active = true
  }
}

function hasActivity(day: HiveOverviewDay): boolean {
  return day.outTokens > 0 || day.inTokens > 0 || day.toolCalls > 0 || day.turns > 0 || day.assistantMessages > 0 || day.userMessages > 0
}

function normalizedRange(value: unknown): OverviewRange {
  return value === '7d' || value === '30d' || value === 'all' ? value : '30d'
}

export function normalizeOverviewRange(value: unknown): OverviewRange {
  return normalizedRange(value)
}

/**
 * Aggregate the already-bucketed session summaries into the overview payload.
 * The range filters by each event's local calendar day; heatmap always covers
 * the last eight weeks so it remains useful while another range is selected.
 */
export function aggregateHiveOverview(
  sessions: readonly HiveOverviewSession[],
  rangeInput: OverviewRange,
  meta: HiveOverviewSnapshotMeta,
): HiveOverviewResult {
  const range = normalizedRange(rangeInput)
  const fixedDays = dayKeysForRange(range, meta.now)
  const startKey = fixedDays[0]
  const selected = new Map<string, DayAccumulator>()
  for (const key of fixedDays) selected.set(key, emptyAccumulator())
  const months = new Map<string, { month: string; outTokens: number; toolCalls: number; hives: number }>()
  const monthSessions = new Map<string, Set<string>>()
  const heats = new Map<string, DayAccumulator>()
  for (const key of heatKeys(meta.now)) heats.set(key, emptyAccumulator())
  const globalTools = new Map<string, HiveOverviewToolCount>()
  const globalFiles = new Map<string, HiveOverviewFileCount>()
  const projects = new Map<string, HiveOverviewProject>()
  const hives: HiveOverviewHive[] = []
  const totals: HiveOverviewTotals = {
    hives: 0, workers: 0, sessions: 0, outTokens: 0, inTokens: 0,
    cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: 0, honeyJars: 0,
    cacheHitRate: 0, toolCalls: 0, toolErrors: 0, toolSuccessRate: 100,
    filesTouched: 0, writeOps: 0, turns: 0, steps: 0, activeDays: 0,
  }
  let lastActivityAt = 0

  for (const session of sessions) {
    let sessionActive = false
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
    hives.push({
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
    })
  }

  totals.honeyJars = Math.floor(totals.outTokens / HONEY_PER_JAR)
  const cacheDenominator = totals.inTokens + totals.cacheReadTokens + totals.cacheWriteTokens
  totals.cacheHitRate = cacheDenominator > 0 ? totals.cacheReadTokens / cacheDenominator * 100 : 0
  totals.toolSuccessRate = totals.toolCalls > 0
    ? Math.max(0, Math.min(100, (totals.toolCalls - totals.toolErrors) / totals.toolCalls * 100))
    : 100
  totals.filesTouched = globalFiles.size
  totals.activeDays = [...selected.values()].filter(day => day.active).length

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

  const tools: HiveOverviewToolRank[] = [...globalTools.entries()]
    .sort((a, b) => b[1].calls - a[1].calls || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([name, stat]) => ({
      name,
      calls: stat.calls,
      errors: stat.errors,
      share: totals.toolCalls > 0 ? stat.calls / totals.toolCalls : 0,
    }))

  const files: HiveOverviewFileRank[] = [...globalFiles.entries()]
    .map(([path, stat]) => ({
      path,
      name: basenameOf(path),
      reads: stat.reads,
      writes: stat.writes,
      score: stat.reads + stat.writes * 2,
    }))
    .sort((a, b) => b.score - a.score || b.writes - a.writes || a.path.localeCompare(b.path))
    .slice(0, 6)

  const projectList = [...projects.values()]
    .sort((a, b) => b.outTokens - a.outTokens || b.hives - a.hives || a.label.localeCompare(b.label))
    .slice(0, 5)

  hives.sort((a, b) => b.updatedAt - a.updatedAt || b.outTokens - a.outTokens)

  return {
    range,
    generatedAt: meta.generatedAt,
    warming: meta.warming,
    scanned: meta.scanned,
    total: meta.total,
    failed: meta.failed,
    truncated: meta.truncated,
    ...(meta.lastError === undefined ? {} : { lastError: meta.lastError }),
    lastActivityAt,
    totals,
    days: dayPoints,
    months: monthPoints,
    heatmap,
    tools,
    files,
    projects: projectList,
    hives: hives.slice(0, 12),
  }
}
