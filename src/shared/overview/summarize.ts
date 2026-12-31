import { filePathOf, isReadTool, isWriteTool } from '../fold'
import { asRecord, clip, isSafeKey, numOf, pad2, textOf } from '../value'
import type { HiveOverviewDay, HiveOverviewFileCount, HiveOverviewSession, HiveOverviewSessionHeader, HiveOverviewToolCount } from './types'

function intOf(value: unknown): number {
  return Math.max(0, Math.round(numOf(value) ?? 0))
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
  const existing = days[key]
  if (existing !== undefined) return existing
  const created = emptyDay()
  days[key] = created
  return created
}

function toolCountOf(day: HiveOverviewDay, tool: string): HiveOverviewToolCount {
  // A crafted tool name must not become a prototype key; its calls are still
  // counted in the totals, just not bucketed by name.
  if (!isSafeKey(tool)) return { calls: 0, errors: 0 }
  const existing = Object.hasOwn(day.tools, tool) ? day.tools[tool] : undefined
  if (existing !== undefined) return existing
  const created: HiveOverviewToolCount = { calls: 0, errors: 0 }
  day.tools[tool] = created
  return created
}

function fileCountOf(day: HiveOverviewDay, path: string): HiveOverviewFileCount {
  if (!isSafeKey(path)) return { reads: 0, writes: 0 }
  const existing = Object.hasOwn(day.files, path) ? day.files[path] : undefined
  if (existing !== undefined) return existing
  const created: HiveOverviewFileCount = { reads: 0, writes: 0 }
  day.files[path] = created
  return created
}

function parsedArgs(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'string' || value.trim() === '') return null
  try {
    return asRecord(JSON.parse(value))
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
    const event = asRecord(raw)
    if (event === null) continue
    const seq = numOf(event.seq)
    const time = numOf(event.time)
    const type = textOf(event.type)
    if (time === undefined || type === undefined) continue
    if (seq !== undefined && seq < cut) continue
    const data = asRecord(event.data) ?? {}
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
        const usage = asRecord(data.usage) ?? {}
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
        const message = asRecord(data.message) ?? {}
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
