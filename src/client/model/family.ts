import { asRecord, callsignCode, numOfOr, textOf, truncate } from '../utils'
import { emptyTotals, workerTintOf } from './derive'
import {
  catalogOf,
  countsOf,
  eventsOf,
  familyParentOf,
  filesOf,
  messagesOf,
  opensOf,
  rowOf,
  teamMembersOf,
  type RawRow,
} from './parse'
import { activeTreeTasks, tasksOf } from './tasks'
import type { FamilyView, HiveAgentView, Translate } from './types'

/**
 * Build the live hive family view from the client sessions snapshot.
 * Pure and defensive: unknown or partial projection data never throws.
 */
export function buildFamily(snapshot: unknown, sessionId: string, t: Translate): FamilyView {
  const byId = asRecord(asRecord(snapshot)?.byId)
  const rows = new Map<string, RawRow>()
  if (byId !== null) {
    for (const key of Object.keys(byId)) {
      const row = rowOf(key, byId[key])
      if (row !== null && (!row.blank || key === sessionId)) rows.set(key, row)
    }
  }
  if (!rows.has(sessionId)) {
    rows.set(sessionId, { id: sessionId, running: false, blank: false, updatedAt: 0, projections: {} })
  }
  let rootId = sessionId
  const seen = new Set<string>([rootId])
  for (;;) {
    const row = rows.get(rootId)
    const parent = row === undefined ? undefined : familyParentOf(row)
    if (parent === undefined || !rows.has(parent) || seen.has(parent)) break
    seen.add(parent)
    rootId = parent
  }
  const children = new Map<string, RawRow[]>()
  for (const row of rows.values()) {
    const parent = familyParentOf(row)
    if (parent === undefined) continue
    const list = children.get(parent) ?? []
    list.push(row)
    children.set(parent, list)
  }
  const ordered: RawRow[] = []
  const visited = new Set<string>()
  const queue = [rootId]
  for (let i = 0; i < queue.length; i += 1) {
    const id = queue[i] as string
    if (visited.has(id)) continue
    visited.add(id)
    const row = rows.get(id)
    if (row === undefined) continue
    ordered.push(row)
    for (const kid of children.get(id) ?? []) queue.push(kid.id)
  }
  const rootRow = rows.get(rootId) as RawRow
  const relatives = new Map(ordered.map(row => [row.id, row]))
  const catalog = catalogOf(relatives)
  const { members, team, tasks: rawTasks } = teamMembersOf(relatives)
  const workerRows = ordered.filter(row => row.id !== rootId)
  workerRows.sort((a, b) => {
    const ca = catalog.get(a.id)?.createdAt ?? Number.POSITIVE_INFINITY
    const cb = catalog.get(b.id)?.createdAt ?? Number.POSITIVE_INFINITY
    return ca - cb || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  })
  const allRows = [rootRow, ...workerRows]
  const agents: HiveAgentView[] = []
  const totals = emptyTotals()
  let firstAt: number | undefined
  let lastAt: number | undefined
  for (const row of allRows) {
    const isLead = row.id === rootId
    const id = row.id
    const identity = asRecord(row.projections.subagent)
    const catalogEntry = catalog.get(id)
    const member = members.get(id)
    const label = textOf(identity?.label) ?? catalogEntry?.label ?? (isLead ? undefined : textOf(row.displayTitle) ?? textOf(row.title))
    let displayName: string
    if (isLead) {
      displayName = t('common.queen')
    } else {
      const candidate = (member?.role !== 'lead' ? member?.name : undefined)
        ?? catalogEntry?.name
        ?? (member?.name !== 'lead' ? member?.name : undefined)
        ?? label
        ?? textOf(row.displayTitle)
        ?? textOf(row.title)
      displayName = candidate !== undefined && candidate !== id ? truncate(candidate, 28) : t('common.workerCode', { code: callsignCode(id) })
    }
    const hive = asRecord(row.projections.hive)
    const counts = countsOf(hive?.counts)
    const recent = eventsOf(hive?.recent)
    const open = opensOf(hive?.open)
    const timeline = asRecord(row.projections.contextTimeline)
    const model = textOf(hive?.model) ?? textOf(timeline?.model)
    const contextWindow = typeof hive?.contextWindow === 'number' && Number.isFinite(hive.contextWindow) && hive.contextWindow > 0
      ? hive.contextWindow : undefined
    const pressureTokens = typeof hive?.pressureTokens === 'number' && Number.isFinite(hive.pressureTokens) && hive.pressureTokens >= 0
      ? hive.pressureTokens : undefined
    const agentFirst = typeof hive?.firstAt === 'number' && Number.isFinite(hive.firstAt) ? hive.firstAt : undefined
    const agentLast = typeof hive?.lastAt === 'number' && Number.isFinite(hive.lastAt) ? hive.lastAt : undefined
    const agent: HiveAgentView = {
      id,
      displayName,
      ...(label === undefined ? {} : { label: truncate(label, 32) }),
      isLead,
      running: row.running,
      failed: member?.phase === 'failed',
      ...(member?.phase === undefined ? {} : { teamPhase: member.phase }),
      ...(textOf(row.parentId) === undefined ? {} : { parentId: textOf(row.parentId) }),
      ...(model === undefined ? {} : { model }),
      hue: isLead ? 38 : workerTintOf(id),
      code: callsignCode(id),
      tokensIn: counts.inTokens ?? 0,
      tokensOut: counts.outTokens ?? 0,
      cacheReadTokens: counts.cacheReadTokens ?? 0,
      cacheWriteTokens: counts.cacheWriteTokens ?? 0,
      reasoningTokens: counts.reasoningTokens ?? 0,
      toolCalls: counts.toolCalls ?? 0,
      toolErrors: counts.toolErrors ?? 0,
      writeOps: counts.writeOps ?? 0,
      assistantMessages: counts.assistantMessages ?? 0,
      compactions: counts.compactions ?? 0,
      reclaimedTokens: counts.reclaimedTokens ?? 0,
      ...(contextWindow === undefined ? {} : { contextWindow }),
      ...(pressureTokens === undefined ? {} : { pressureTokens }),
      files: filesOf(hive?.files),
      messages: messagesOf(hive?.messages),
      open,
      recent,
      departure: typeof hive?.departure === 'number' ? hive.departure : undefined,
      cut: typeof hive?.cut === 'number' ? hive.cut : numOfOr(identity?.seq),
      ...(agentFirst === undefined ? {} : { firstAt: agentFirst }),
      ...(agentLast === undefined ? {} : { lastAt: agentLast }),
      updatedAt: row.updatedAt,
    }
    agents.push(agent)
    totals.inTokens += counts.inTokens ?? 0
    totals.outTokens += counts.outTokens ?? 0
    totals.cacheReadTokens += counts.cacheReadTokens ?? 0
    totals.cacheWriteTokens += counts.cacheWriteTokens ?? 0
    totals.reasoningTokens += counts.reasoningTokens ?? 0
    totals.toolCalls += counts.toolCalls ?? 0
    totals.toolErrors += counts.toolErrors ?? 0
    totals.writeOps += counts.writeOps ?? 0
    totals.assistantMessages += counts.assistantMessages ?? 0
    totals.userMessages += counts.userMessages ?? 0
    totals.turns += counts.turns ?? 0
    totals.steps += counts.steps ?? 0
    totals.compactions += counts.compactions ?? 0
    totals.reclaimedTokens += counts.reclaimedTokens ?? 0
    if (agentFirst !== undefined && (firstAt === undefined || agentFirst < firstAt)) firstAt = agentFirst
    if (agentLast !== undefined && (lastAt === undefined || agentLast > lastAt)) lastAt = agentLast
  }
  const title = textOf(rootRow.displayTitle) ?? textOf(rootRow.title) ?? t('common.defaultTitle')
  const rawViewVersion = asRecord(rootRow.projections.hive)?.v
  const viewVersion = typeof rawViewVersion === 'number' && Number.isFinite(rawViewVersion) ? rawViewVersion : undefined
  return {
    sessionId,
    rootId,
    title,
    teamEnabled: team !== null,
    agents,
    tasks: rawTasks.length ? tasksOf(rawTasks) : activeTreeTasks(rootRow.projections.timeline),
    totals,
    ...(viewVersion === undefined ? {} : { viewVersion }),
    ...(firstAt === undefined ? {} : { firstAt }),
    ...(lastAt === undefined ? {} : { lastAt }),
  }
}
