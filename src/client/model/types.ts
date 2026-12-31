import type { HiveCounts, HiveEvent, HiveFileStat, HiveMessage, HiveOpenCall } from '../../shared/hive'

export type Translate = (key: string, params?: Record<string, string | number>) => string

export interface HiveAgentView {
  id: string
  displayName: string
  label?: string
  isLead: boolean
  running: boolean
  failed: boolean
  teamPhase?: string
  parentId?: string
  model?: string
  hue: number
  code: string
  tokensIn: number
  tokensOut: number
  cacheReadTokens: number
  cacheWriteTokens: number
  reasoningTokens: number
  toolCalls: number
  toolErrors: number
  writeOps: number
  assistantMessages: number
  compactions: number
  reclaimedTokens: number
  contextWindow?: number
  pressureTokens?: number
  files: HiveFileStat[]
  messages: HiveMessage[]
  open: HiveOpenCall[]
  recent: (HiveEvent & { at?: number })[]
  cut?: number
  departure?: number
  firstAt?: number
  lastAt?: number
  updatedAt: number
}

export interface HiveTaskView {
  id: string
  subject: string
  status: 'pending' | 'in_progress' | 'completed'
  ownerId?: string
  ownerName?: string
  blockedBy: string[]
  ready: boolean
  blocked: boolean
}

/** The family roll-up uses the same fields as the host-side hive counts. */
export type HiveTotals = HiveCounts

export interface FamilyView {
  sessionId: string
  rootId: string
  title: string
  teamEnabled: boolean
  agents: HiveAgentView[]
  tasks: HiveTaskView[]
  totals: HiveTotals
  /** The `hive.v` the payload declared, kept so the UI can flag a mismatch. */
  viewVersion?: number
  firstAt?: number
  lastAt?: number
}

export interface Broadcast {
  id: string
  time: number
  text: string
  tone: 'info' | 'tool' | 'success' | 'warn' | 'error' | 'epic'
  agentId?: string
}

export type HivePhase = 'idle' | 'working' | 'victory'

export interface SwarmSnapshot {
  sessionId: string
  title: string
  phase: HivePhase
  agents: HiveAgentView[]
  tasks: HiveTaskView[]
  teamEnabled: boolean
  totals: HiveTotals
  combo: number
  comboAt: number
  bestCombo: number
  peakAgents: number
  observed: boolean
  broadcasts: Broadcast[]
  /** Declared `hive.v`; absent on hosts that never wrote a view. */
  viewVersion?: number
  firstAt?: number
  lastAt?: number
  eventTimes: readonly number[]
}

export const COMBO_WINDOW_MS = 8000
export const FRENZY_COMBO = 12
export const STALL_MS = 45000
export const JAR_CAPACITY = 10000
export const TICKER_MAX = 36
/** Cells shown before the first “show more”: four rows of six, no hard limit. */
export const MAX_DISPLAY_TASKS = 24
export const TASK_PAGE_SIZE = 24
