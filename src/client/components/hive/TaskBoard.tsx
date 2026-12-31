import { Fragment, createElement as h, useEffect, useRef, useState } from 'react'
import { MAX_DISPLAY_TASKS, TASK_PAGE_SIZE, isStalled, type SwarmSnapshot, type Translate } from '../../model'
import { plural } from '../../i18n'
import { formatCompact } from '../../utils'
import { GardenIcon, GardenMark } from '../GardenView'
import { IconArrow } from '../../icons'
import { taskCellGlyphOf, taskCellLabelOf, taskTitleOf } from './status'

function chunkRows<T>(items: readonly T[], perRow: number): T[][] {
  const rows: T[][] = []
  for (let offset = 0; offset < items.length; offset += perRow) rows.push(items.slice(offset, offset + perRow))
  return rows
}

/**
 * The task comb: crew chips plus a six-per-row grid of leaf tasks. Falls back to
 * the member roster when the session has no task board.
 *
 * Every visible cell is a real button, so the whole grid is Tab reachable and
 * each cell announces its state; “show more” appends one page and moves focus
 * to the last appended cell.
 */
export function TaskBoard({ snapshot, t, now, sessionId, selectedId, pick }: {
  snapshot: SwarmSnapshot
  t: Translate
  now: number
  sessionId: string
  selectedId: string | null
  pick: (id: string | null) => void
}) {
  const [visibleTasks, setVisibleTasks] = useState(MAX_DISPLAY_TASKS)
  const [announced, setAnnounced] = useState(false)
  const [pageExpanded, setPageExpanded] = useState(false)
  const board = useRef<HTMLDivElement>(null)
  useEffect(() => {
    setVisibleTasks(MAX_DISPLAY_TASKS)
    setAnnounced(false)
    setPageExpanded(false)
  }, [sessionId])
  const doneTasks = snapshot.tasks.filter(task => task.status === 'completed').length
  const totalTasks = snapshot.tasks.length
  const shownTasks = snapshot.tasks.slice(0, visibleTasks)
  const hiddenTasks = snapshot.tasks.length - shownTasks.length
  const taskRows = chunkRows(shownTasks, 6)

  const expand = (): void => {
    setVisibleTasks(count => count + TASK_PAGE_SIZE)
    setAnnounced(true)
    setPageExpanded(true)
  }
  useEffect(() => {
    if (!announced) return
    const cells = board.current?.querySelectorAll<HTMLButtonElement>('.hv-cell')
    cells?.[cells.length - 1]?.focus()
  }, [announced, visibleTasks])

  return (
    <section className="hv-panel hv-board" aria-label={t(totalTasks ? 'theme.tasks' : 'theme.members')}>
      <header className="hv-panel-head">
        <div className="hv-panel-title"><GardenIcon name={totalTasks ? 'tasks' : 'agents'} />{t(totalTasks ? 'theme.tasks' : 'theme.members')}</div>
        <div className="hv-panel-meta">
          {totalTasks > 0 ? <span>{doneTasks} / {totalTasks}</span> : null}
          {totalTasks > 0 ? (
            <span className="hv-progress" aria-hidden="true"><i style={{ width: `${totalTasks > 0 ? Math.round(doneTasks / totalTasks * 100) : 0}%` }} /></span>
          ) : null}
        </div>
      </header>
      {totalTasks > 0 ? <div className="hv-crew">
        <span className="hv-crew-label">{t('hud.crew')}</span>
        {snapshot.agents.map(agent => (
          <button
            type="button"
            key={agent.id}
            className={`hv-crew-chip${selectedId === agent.id ? ' is-selected' : ''}`}
            onClick={() => pick(agent.id)}
            title={t('hud.inspector.openAgent', { name: agent.displayName })}
            aria-label={t('hud.inspector.openAgent', { name: agent.displayName })}
          >
            <i style={{ background: `hsl(${agent.hue} 92% 64%)` }} aria-hidden="true" />
            <span>{agent.displayName}</span>
            {agent.running ? <b className="hv-crew-running" aria-hidden="true" /> : null}
          </button>
        ))}
      </div> : null}
      {totalTasks === 0 ? (
        <div className="hv-garden-roster">
          {snapshot.agents.map(agent => (
            <button type="button" key={agent.id} onClick={() => pick(agent.id)}>
              <GardenMark />
              <strong>{agent.displayName}</strong>
              <span>{formatCompact(agent.tokensOut)} {t('unit.tokens')}</span>
              <span className={agent.running ? 'is-working' : ''}>{t(agent.failed ? 'hud.inspector.state.failed' : isStalled(agent, now) ? 'hud.inspector.state.stalled' : agent.running ? 'theme.running' : 'hud.inspector.state.idle')}</span>
              <IconArrow size={14} />
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="hv-comb-legend" role="group" aria-label={t('hud.cell.legend')}>
            {(['todo', 'inProgress', 'completed', 'blocked'] as const).map(kind => (
              <span key={kind} className={`hv-comb-legend-item is-${kind}`}>
                <i aria-hidden="true" />{t(`hud.cell.${kind}`)}
              </span>
            ))}
          </div>
          <div className="hv-comb" ref={board}>
            {taskRows.map((row, rowIndex) => (
              <div key={`task-row-${rowIndex}`} className="hv-comb-row">
                {row.map((task, columnIndex) => {
                  const index = rowIndex * 6 + columnIndex
                  const owned = task.ownerId !== undefined
                  return (
                    <button
                      type="button"
                      key={task.id}
                      className={`hv-cell is-${task.blocked ? 'blocked' : task.status}${owned ? '' : ' is-static'}`}
                      title={taskTitleOf(task, t)}
                      aria-label={taskCellLabelOf(task, t)}
                      onClick={() => { if (task.ownerId !== undefined) pick(task.ownerId) }}
                    >
                      <span className="hv-cell-inner">
                        <span className="hv-cell-top">
                          <span className="hv-cell-index">{String(index + 1).padStart(2, '0')}</span>
                          <span className="hv-cell-icon" aria-hidden="true">{taskCellGlyphOf(task)}</span>
                        </span>
                        <span className="hv-cell-subject">{task.subject}</span>
                        <span className="hv-cell-owner">{task.ownerName !== undefined ? task.ownerName : task.blocked ? '⏸' : '·'}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
          {hiddenTasks > 0 ? (
            <button type="button" className="hv-board-more" aria-expanded={pageExpanded} onClick={expand}>
              {plural(t, 'hud.expandTasks', hiddenTasks)}
            </button>
          ) : (
            <p className="hv-settings-sr" role="status" aria-live="polite">{plural(t, 'hud.tasksExpanded', totalTasks)}</p>
          )}
        </>
      )}
    </section>
  )
}
