export type OverviewRange = '7d' | '30d' | 'all'

export const HONEY_PER_JAR = 10000

/** Bumped when the counting rules change, so old/new numbers are not compared. */
export const OVERVIEW_SCHEMA_VERSION = '0.7.0'

/** Filters executed in the aggregation layer; they never touch the scan cache. */
export interface HiveOverviewFilters {
  cwd?: string
}

export interface HiveOverviewTopNEntry {
  shown: number
  total: number
}

/** How many ranked rows the payload carries versus how many exist. */
export interface HiveOverviewTopN {
  tools: HiveOverviewTopNEntry
  files: HiveOverviewTopNEntry
  projects: HiveOverviewTopNEntry
  hives: HiveOverviewTopNEntry
}

export interface HiveOverviewCompareRange {
  from: string
  to: string
}

export interface HiveOverviewHeatMeta {
  weeks: number
  start: string
  end: string
}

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
  /** Sessions whose read hit the per-session or per-scan time budget. */
  stalledSessions: number
  /** Sessions re-read in full because the host exposes no incremental cursor. */
  fullReads: number
  lastError?: string
  lastActivityAt: number
  totals: HiveOverviewTotals
  /** Same-rule totals of the previous period; absent for `all` or no history. */
  prevTotals?: HiveOverviewTotals
  compareRange?: HiveOverviewCompareRange
  filters?: HiveOverviewFilters
  topN?: HiveOverviewTopN
  heatmapMeta?: HiveOverviewHeatMeta
  schemaVersion?: string
  days: HiveOverviewDayPoint[]
  months: HiveOverviewMonthPoint[]
  heatmap: HiveOverviewHeatCell[]
  tools: HiveOverviewToolRank[]
  files: HiveOverviewFileRank[]
  projects: HiveOverviewProject[]
  /** Main sessions only; subagent sessions live in `workerHives`. */
  hives: HiveOverviewHive[]
  /** Subagent sessions, listed only when the reader asks for them. */
  workerHives?: HiveOverviewHive[]
}

export interface HiveOverviewSnapshotMeta {
  now: number
  generatedAt: number
  warming: boolean
  scanned: number
  total: number
  failed: number
  truncated: boolean
  stalledSessions: number
  fullReads: number
  lastError?: string
  filters?: HiveOverviewFilters
}
