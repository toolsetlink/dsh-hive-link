import type { HiveEvent } from '../../../shared/hive'
import {
  activeComboOf,
  isFrenzy,
  isStalled,
  toolNoteKeyOf,
  verbKeyOf,
  type SwarmSnapshot,
  type Translate,
} from '../../model'
import { formatCompact, formatDuration } from '../../utils'

export function clockOf(time: number): string {
  try {
    return new Date(time).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch {
    return ''
  }
}

export function statusOf(snapshot: SwarmSnapshot, t: Translate, now: number): { key: string; tone: string; label: string; anyRunning: boolean; combo: number; frenzy: boolean; stalled: boolean } {
  const anyRunning = snapshot.agents.some(agent => agent.running)
  const combo = activeComboOf(snapshot, now)
  const frenzy = anyRunning && isFrenzy(combo)
  const stalled = snapshot.agents.some(agent => isStalled(agent, now))
  if (anyRunning) {
    if (stalled) return { key: 'stalled', tone: 'warn', label: t('hud.status.stalled'), anyRunning, combo, frenzy, stalled }
    if (frenzy) return { key: 'frenzy', tone: 'frenzy', label: t('hud.status.frenzy'), anyRunning, combo, frenzy, stalled }
    return { key: 'working', tone: 'live', label: t('hud.status.working'), anyRunning, combo, frenzy, stalled }
  }
  if (snapshot.phase === 'victory') return { key: 'victory', tone: 'victory', label: t('hud.status.victory'), anyRunning, combo, frenzy, stalled }
  return { key: 'idle', tone: 'idle', label: t('hud.status.idle'), anyRunning, combo, frenzy, stalled }
}

export function gardenNote(snapshot: SwarmSnapshot, t: Translate) {
  if (snapshot.phase === 'victory') return t('ticker.victory')
  const working = snapshot.agents.filter(agent => agent.running)
  if (working.length) return t('broadcast.busy', { names: working.map(agent => agent.displayName).join(' · ') })
  if (snapshot.lastAt) return t('ticker.wrapUp', { honey: formatCompact(snapshot.totals.outTokens) })
  return t('broadcast.idleHint')
}

export function taskTitleOf(task: SwarmSnapshot['tasks'][number], t: Translate): string {
  const parts = [task.subject]
  if (task.ownerName !== undefined) parts.push(t('hud.tooltip.owner', { name: task.ownerName }))
  if (task.blocked) parts.push(t('hud.tooltip.blocked'))
  return parts.join(' · ')
}

export function taskCellStatusOf(task: SwarmSnapshot['tasks'][number], t: Translate): string {
  if (task.blocked) return t('hud.cell.blocked')
  if (task.status === 'completed') return t('hud.cell.completed')
  if (task.status === 'in_progress') return t('hud.cell.inProgress')
  return t('hud.cell.todo')
}

export function taskCellLabelOf(task: SwarmSnapshot['tasks'][number], t: Translate): string {
  const owner = task.ownerName ?? t('hud.cell.noOwner')
  if (task.blocked) {
    return t(task.blockedBy.length > 1 ? 'hud.cell.aria.blockedMany' : 'hud.cell.aria.blocked', {
      subject: task.subject, owner, n: task.blockedBy.length,
    })
  }
  if (task.ownerName === undefined) return t('hud.cell.aria.todo', { subject: task.subject })
  return t('hud.cell.aria.owned', {
    status: taskCellStatusOf(task, t), subject: task.subject, owner,
  })
}

/** The single glyph per state, kept in sync with the legend and aria words. */
export function taskCellGlyphOf(task: SwarmSnapshot['tasks'][number]): string {
  if (task.blocked) return '⏸'
  if (task.status === 'completed') return '✓'
  if (task.status === 'in_progress') return '●'
  return '○'
}

export function eventLineOf(event: HiveEvent, t: Translate): string {
  switch (event.kind) {
    case 'tool-start': {
      const tool = event.tool ?? 'tool'
      const verb = t(verbKeyOf(tool))
      const note = toolNoteKeyOf(tool)
      return `${verb} ${tool}${event.target !== undefined ? ` · ${event.target}` : ''}${note === undefined ? '' : ` · ${t(note)}`}`
    }
    case 'tool-end':
      return `${event.tool ?? 'tool'} ${t(event.ok === false ? 'hud.event.fail' : 'hud.event.ok')}${event.ms === undefined ? '' : t('hud.event.took', { duration: formatDuration(t, event.ms) })}`
    case 'assistant':
      return `+${formatCompact(event.outTokens ?? 0)} · ${t('hud.label.honey')}`
    case 'task-tree':
      return t('hud.inspector.tree')
    case 'team-task':
      return `${event.subject ?? event.taskId ?? ''} · ${event.status ?? ''}`
    case 'subagent':
      return `${event.name ?? event.label ?? event.childId ?? ''}`
    case 'team-mode':
      return t(event.enabled === true ? 'hud.event.teamOn' : 'hud.event.teamOff')
    case 'turn-end':
      return t(event.reason === 'error' ? 'hud.inspector.state.failed' : 'hud.inspector.home')
    case 'turn-start':
      return t('hud.inspector.state.running')
    case 'step':
      return t('hud.inspector.step')
    case 'user':
      return t('hud.inspector.user')
    case 'surface':
      return t('amber.surface')
    case 'context':
      return t('hud.inspector.context', { model: event.model ?? '—', window: event.window === undefined ? '—' : formatCompact(event.window) })
    case 'compaction':
      return event.reclaimed === undefined ? t('amber.unknownNet')
        : t(event.pruned === true ? 'hud.inspector.pruned' : 'hud.inspector.compacted', { n: formatCompact(event.reclaimed) })
    default:
      return event.kind
  }
}
