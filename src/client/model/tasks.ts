import { asRecord, textOf, truncate } from '../utils'
import type { HiveTaskView } from './types'

export function tasksOf(raw: readonly unknown[]): HiveTaskView[] {
  const out: HiveTaskView[] = []
  for (const item of raw) {
    const rec = asRecord(item)
    if (rec === null) continue
    const id = textOf(rec.id)
    const subject = textOf(rec.subject)
    if (id === undefined || subject === undefined) continue
    const rawStatus = rec.status
    const status = rawStatus === 'in_progress' || rawStatus === 'completed' ? rawStatus : 'pending'
    const ownerId = textOf(rec.ownerId)
    const ownerName = textOf(rec.ownerName)
    const blockedBy = Array.isArray(rec.blockedBy) ? rec.blockedBy.filter((v): v is string => typeof v === 'string' && v !== '') : []
    const ready = rec.ready === true
    out.push({
      id,
      subject: truncate(subject, 80),
      status,
      ...(ownerId === undefined ? {} : { ownerId }),
      ...(ownerName === undefined ? {} : { ownerName }),
      blockedBy,
      ready,
      blocked: status === 'pending' && blockedBy.length > 0 && !ready,
    })
  }
  return out
}

// The DSH task dock counts leaf tasks in the active timeline tree. Its
// parents are summaries, and retired tasks no longer contribute to progress.
export function treeTasksOf(tree: unknown): HiveTaskView[] {
  const tasks = asRecord(tree)?.tasks
  if (!Array.isArray(tasks)) return []
  const visible = tasks.filter(task => task && task.status !== 'retired')
  const parents = new Set(visible.map(task => task.parent))
  return visible.filter(task => !parents.has(task.id) && textOf(task.id) && textOf(task.title)).map(task => ({
    id: task.id, subject: truncate(task.title, 80),
    status: task.status === 'done' ? 'completed' : task.status === 'active' ? 'in_progress' : 'pending',
    blockedBy: [], ready: task.status === 'pending', blocked: task.status === 'blocked',
  }))
}

export function activeTreeTasks(timeline: unknown): HiveTaskView[] {
  const view = asRecord(timeline)
  return Array.isArray(view?.trees) ? treeTasksOf(view.trees.find(tree => tree?.id === view.activeTreeId)) : []
}
