import { isSupportedViewVersion } from '../../../shared/hive'
import { isStalled, type SwarmSnapshot, type Translate } from '../../model'
import { truncate } from '../../utils'

export interface HiveAlert {
  key: string
  tone: 'warn' | 'error'
  text: string
}

/**
 * Strip-level alerts: view-version drift, stalled workers, blocked tasks and
 * recent tool failures. Kept in one place so every surface warns the same way.
 */
export function useAlerts(snapshot: SwarmSnapshot, t: Translate, now: number): HiveAlert[] {
  const warningItems: HiveAlert[] = []
  if (snapshot.viewVersion !== undefined && !isSupportedViewVersion(snapshot.viewVersion)) {
    warningItems.push({ key: 'view-version', tone: 'warn', text: t('alert.viewVersion', { v: snapshot.viewVersion }) })
  }
  for (const agent of snapshot.agents) {
    if (isStalled(agent, now)) warningItems.push({ key: `stalled-${agent.id}`, tone: 'warn', text: t('alert.stalled', { agent: agent.displayName }) })
  }
  for (const task of snapshot.tasks.filter(candidate => candidate.blocked).slice(0, 2)) {
    warningItems.push({ key: `blocked-${task.id}`, tone: 'warn', text: t('alert.blocked', { subject: truncate(task.subject, 36) }) })
  }
  const errorAlerts: HiveAlert[] = []
  for (const agent of snapshot.agents) {
    for (let index = agent.recent.length - 1; index >= 0; index -= 1) {
      const recent = agent.recent[index]
      if (recent?.kind !== 'tool-end' || recent.ok !== false) continue
      if (now - recent.time > 120000) break
      errorAlerts.push({ key: `error-${agent.id}-${recent.seq}`, tone: 'error', text: t('alert.toolError', { agent: agent.displayName, tool: recent.tool ?? 'tool' }) })
      break
    }
  }
  return [...warningItems, ...errorAlerts.slice(0, 2)].slice(0, 4)
}
