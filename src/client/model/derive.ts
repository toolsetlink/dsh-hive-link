import type { HiveCounts, HiveEvent } from '../../shared/hive'
import { shortHash } from '../utils'
import {
  COMBO_WINDOW_MS,
  FRENZY_COMBO,
  JAR_CAPACITY,
  STALL_MS,
  type HiveAgentView,
  type HiveTaskView,
  type SwarmSnapshot,
} from './types'

const WORKER_TINTS = [34, 24, 42, 18, 48, 30] as const

export function workerTintOf(id: string): number {
  return WORKER_TINTS[shortHash(id) % WORKER_TINTS.length] ?? 34
}

export function activeComboOf(snapshot: Pick<SwarmSnapshot, 'combo' | 'comboAt'>, now: number): number {
  return now - snapshot.comboAt <= COMBO_WINDOW_MS ? snapshot.combo : 0
}

export function isFrenzy(combo: number): boolean {
  return combo >= FRENZY_COMBO
}

export function isStalled(agent: Pick<HiveAgentView, 'running' | 'lastAt'>, now: number): boolean {
  return agent.running && agent.lastAt !== undefined && now - agent.lastAt > STALL_MS
}

export function verbKeyOf(tool: string): string {
  const t = tool.toLowerCase()
  if (/^(read|read_image|read_file|view|cat)\b/.test(t) || t === 'read' || t === 'read_image') return 'verb.read'
  if (/^(grep|glob|search|find|ls|list|web_search)/.test(t)) return 'verb.scout'
  // `run_code` runs a program whose inner tool calls the projection does not
  // expand, so it reads as code execution rather than another shell command.
  if (/^run_code\b/.test(t)) return 'verb.code'
  if (/^(bash|shell|terminal|exec|command|subprocess)/.test(t)) return 'verb.run'
  if (/(write|edit|apply_patch|patch|str_replace|create)/.test(t)) return 'verb.build'
  if (/^(web|fetch|http|curl|web_fetch)/.test(t)) return 'verb.voyage'
  if (/^(cua|computer_use)/.test(t)) return 'verb.cua'
  if (/^timeline_/.test(t)) return 'verb.plot'
  if (/^(team_|send_message|wait_agent|list_agents)/.test(t)) return 'verb.organize'
  if (/^skill\b/.test(t)) return 'verb.study'
  if (/^(present|document_)/.test(t)) return 'verb.present'
  if (/(subagent|spawn|team|agent|message|workflow|send_message)/.test(t)) return 'verb.rally'
  return 'verb.tool'
}

/**
 * Display-only note for tools whose payload stays opaque on the wire. The
 * projection keeps the original shape; the interface just says that the nested
 * calls are not expanded instead of looking incomplete.
 */
export function toolNoteKeyOf(tool: string): string | undefined {
  return /^run_code\b/i.test(tool) ? 'tool.note.runCode' : undefined
}

export function isScoringKind(kind: HiveEvent['kind']): boolean {
  return kind === 'tool-start' || kind === 'tool-end' || kind === 'assistant' || kind === 'team-task' || kind === 'team-mode' || kind === 'subagent'
}

export function emptyTotals(): HiveCounts {
  return {
    inTokens: 0, outTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: 0,
    toolCalls: 0, toolErrors: 0, writeOps: 0, assistantMessages: 0, userMessages: 0, turns: 0, steps: 0,
    compactions: 0, reclaimedTokens: 0,
  }
}

/**
 * Signature of everything the replay builder reads. Building the amber tape is
 * the expensive step, so `AtlasView` memoises on this key instead of on the
 * snapshot object, which is new on every store publish.
 */
export function replayKeyOf(agents: readonly HiveAgentView[]): string {
  return agents.map(agent => `${agent.id}:${agent.recent.at(-1)?.seq ?? 0}:${agent.running ? 1 : 0}`).join('|')
}

export function taskSignature(tasks: readonly HiveTaskView[]): string {
  return tasks.map(task => `${task.id}:${task.status}:${task.ownerId ?? ''}:${task.ownerName ?? ''}:${task.subject}:${task.blocked ? '1' : '0'}`).join('|')
}

export function maxSeqOf(events: readonly HiveEvent[]): number {
  let max = 0
  for (const event of events) if (event.seq > max) max = event.seq
  return max
}

export function bestWorkerOf(agents: readonly HiveAgentView[]): HiveAgentView | null {
  let best: HiveAgentView | null = null
  let bestScore = -1
  for (const agent of agents) {
    if (agent.isLead) continue
    const score = agent.tokensOut + agent.toolCalls * 25 + agent.writeOps * 40 + shortHash(agent.id) % 1
    if (score > bestScore) {
      bestScore = score
      best = agent
    }
  }
  return best
}

export function levelOf(peakAgents: number): { level: number; key: string } {
  if (peakAgents <= 1) return { level: 1, key: 'level.solo' }
  if (peakAgents <= 3) return { level: 2, key: 'level.scout' }
  if (peakAgents <= 6) return { level: 3, key: 'level.squad' }
  if (peakAgents <= 12) return { level: 4, key: 'level.swarm' }
  if (peakAgents <= 24) return { level: 5, key: 'level.flood' }
  return { level: 6, key: 'level.mega' }
}

export function jarStateOf(outTokens: number): { jars: number; fill: number } {
  const safe = Math.max(0, outTokens)
  const jars = Math.floor(safe / JAR_CAPACITY)
  const fill = (safe % JAR_CAPACITY) / JAR_CAPACITY
  return { jars, fill: safe > 0 && fill === 0 ? 1 : fill }
}
