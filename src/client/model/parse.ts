import type { HiveCounts, HiveEvent, HiveFileStat, HiveMessage, HiveOpenCall } from '../../shared/hive'
import { asRecord, numOfOr, textOf, type Rec } from '../utils'

export function countsOf(value: unknown): Partial<HiveCounts> {
  const rec = asRecord(value)
  if (rec === null) return {}
  return {
    inTokens: numOfOr(rec.inTokens),
    outTokens: numOfOr(rec.outTokens),
    cacheReadTokens: numOfOr(rec.cacheReadTokens),
    cacheWriteTokens: numOfOr(rec.cacheWriteTokens),
    reasoningTokens: numOfOr(rec.reasoningTokens),
    toolCalls: numOfOr(rec.toolCalls),
    toolErrors: numOfOr(rec.toolErrors),
    assistantMessages: numOfOr(rec.assistantMessages),
    userMessages: numOfOr(rec.userMessages),
    steps: numOfOr(rec.steps),
    turns: numOfOr(rec.turns),
    writeOps: numOfOr(rec.writeOps),
    compactions: numOfOr(rec.compactions),
    reclaimedTokens: numOfOr(rec.reclaimedTokens),
  }
}

export function messagesOf(value: unknown): HiveMessage[] {
  if (!Array.isArray(value)) return []
  const out: HiveMessage[] = []
  for (const item of value) {
    const rec = asRecord(item)
    if (rec === null) continue
    if (typeof rec.seq !== 'number' || typeof rec.time !== 'number') continue
    const to = textOf(rec.to)
    const text = textOf(rec.text)
    out.push({ seq: rec.seq, time: rec.time, ...(to === undefined ? {} : { to }), ...(text === undefined ? {} : { text }) })
  }
  return out
}

export function filesOf(value: unknown): HiveFileStat[] {
  if (!Array.isArray(value)) return []
  const out: HiveFileStat[] = []
  for (const item of value) {
    const rec = asRecord(item)
    if (rec === null) continue
    const path = textOf(rec.path)
    const name = textOf(rec.name)
    if (path === undefined || name === undefined) continue
    out.push({
      path,
      name,
      reads: numOfOr(rec.reads),
      writes: numOfOr(rec.writes),
      lastAt: numOfOr(rec.lastAt),
    })
  }
  return out
}

export function eventsOf(value: unknown): HiveEvent[] {
  if (!Array.isArray(value)) return []
  const out: HiveEvent[] = []
  for (const item of value) {
    const rec = asRecord(item)
    if (rec === null) continue
    if (typeof rec.seq !== 'number' || typeof rec.time !== 'number') continue
    const kind = textOf(rec.kind)
    if (kind === undefined) continue
    out.push(rec as unknown as HiveEvent)
  }
  return out
}

export function opensOf(value: unknown): HiveOpenCall[] {
  if (!Array.isArray(value)) return []
  const out: HiveOpenCall[] = []
  for (const item of value) {
    const rec = asRecord(item)
    if (rec === null) continue
    const callId = textOf(rec.callId)
    const tool = textOf(rec.tool)
    if (callId === undefined || tool === undefined) continue
    const target = textOf(rec.target)
    out.push({ callId, time: numOfOr(rec.time), tool, ...(target === undefined ? {} : { target }) })
  }
  return out
}

export interface RawRow {
  id: string
  title?: string
  displayTitle?: string
  parentId?: string
  origin?: string
  running: boolean
  blank: boolean
  updatedAt: number
  projections: Rec
}

export function rowOf(id: string, value: unknown): RawRow | null {
  const rec = asRecord(value)
  if (rec === null) return null
  return {
    id,
    ...(textOf(rec.title) === undefined ? {} : { title: textOf(rec.title) }),
    ...(textOf(rec.displayTitle) === undefined ? {} : { displayTitle: textOf(rec.displayTitle) }),
    ...(textOf(rec.parentId) === undefined ? {} : { parentId: textOf(rec.parentId) }),
    ...(textOf(rec.origin) === undefined ? {} : { origin: textOf(rec.origin) }),
    running: rec.running === true,
    blank: rec.blank === true,
    updatedAt: numOfOr(rec.updatedAt),
    projections: asRecord(rec.projectionValues) ?? {},
  }
}

export function familyParentOf(row: RawRow): string | undefined {
  return row.origin === 'subagent' ? row.parentId : undefined
}

export interface CatalogEntry { id: string; name?: string; label?: string; createdAt?: number }

export function catalogOf(rows: ReadonlyMap<string, RawRow>): Map<string, CatalogEntry> {
  const out = new Map<string, CatalogEntry>()
  for (const row of rows.values()) {
    const entries = row.projections.subagentCatalog
    if (!Array.isArray(entries)) continue
    for (const item of entries) {
      const rec = asRecord(item)
      if (rec === null) continue
      const id = textOf(rec.id)
      if (id === undefined) continue
      const name = textOf(rec.name)
      const label = textOf(rec.label)
      const createdAt = typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt) ? rec.createdAt : undefined
      out.set(id, {
        id,
        ...(name === undefined ? {} : { name }),
        ...(label === undefined ? {} : { label }),
        ...(createdAt === undefined ? {} : { createdAt }),
      })
    }
  }
  return out
}

export interface TeamMemberEntry { id: string; name?: string; role?: string; phase?: string }

export function teamMembersOf(rows: ReadonlyMap<string, RawRow>): { members: Map<string, TeamMemberEntry>; team: Rec | null; tasks: unknown[] } {
  const members = new Map<string, TeamMemberEntry>()
  let team: Rec | null = null
  let tasks: unknown[] = []
  for (const row of rows.values()) {
    const candidate = asRecord(row.projections.agentTeam)
    if (candidate === null) continue
    const candidateMembers = Array.isArray(candidate.members) ? candidate.members : []
    const candidateTasks = Array.isArray(candidate.tasks) ? candidate.tasks : []
    if (team === null && (candidate.enabled === true || candidateMembers.length > 0 || candidateTasks.length > 0)) {
      team = candidate
      tasks = candidateTasks
    }
    for (const item of candidateMembers) {
      const rec = asRecord(item)
      if (rec === null) continue
      const id = textOf(rec.id)
      if (id === undefined) continue
      const name = textOf(rec.name)
      const role = textOf(rec.role)
      const phase = textOf(rec.phase)
      members.set(id, {
        id,
        ...(name === undefined ? {} : { name }),
        ...(role === undefined ? {} : { role }),
        ...(phase === undefined ? {} : { phase }),
      })
    }
  }
  return { members, team, tasks }
}
