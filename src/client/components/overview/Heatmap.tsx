import { createElement as h, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { HiveOverviewHeatCell, HiveOverviewResult } from '../../../shared/overview'
import type { Translate } from '../../model'
import { formatCompact, formatInt } from '../../utils'
import { plural } from '../../i18n'
import { heatGrid, heatLevel, monthDayOf, weekdayOf } from './model'
import { CardHead } from './glyphs'

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const

function cellLabel(cell: HiveOverviewHeatCell, t: Translate): string {
  return plural(t, 'overview.heat.cell', cell.toolCalls, {
    date: monthDayOf(cell.date),
    weekday: t(`weekday.${weekdayOf(cell.date) + 1}`),
    honey: formatCompact(cell.outTokens),
    tools: cell.toolCalls,
  })
}

/**
 * Fixed eight-week heatmap. Every day is a button in one roving tab stop so the
 * grid stays reachable with four arrow keys instead of 56 Tab presses, and each
 * cell reports its weekday, date and three counts.
 */
export function Heatmap({ data, t }: { data: HiveOverviewResult; t: Translate }) {
  const cells = data.heatmap
  const columns = heatGrid(cells)
  const order = new Map(cells.map((cell, index) => [cell.date, index]))
  const max = Math.max(1, ...cells.map(cell => cell.outTokens))
  const activeDays = cells.filter(cell => cell.outTokens > 0).length
  const peak = cells.reduce<HiveOverviewHeatCell | undefined>(
    (best, cell) => cell.outTokens > (best?.outTokens ?? 0) ? cell : best, undefined)
  const [active, setActive] = useState(() => Math.max(0, cells.length - 1))
  const grid = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (active > cells.length - 1) setActive(Math.max(0, cells.length - 1))
  }, [cells.length, active])

  const focusAt = (next: number): void => {
    const clamped = Math.max(0, Math.min(cells.length - 1, next))
    setActive(clamped)
    grid.current?.querySelector<HTMLElement>(`[data-heat-index="${clamped}"]`)?.focus()
  }

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1
      : event.key === 'ArrowLeft' ? -7 : event.key === 'ArrowRight' ? 7 : 0
    if (step !== 0) {
      event.preventDefault()
      focusAt(active + step)
      return
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      const columnStart = Math.floor(active / 7) * 7
      focusAt(event.key === 'Home' ? columnStart : columnStart + 6)
    }
  }

  return (
    <article className="hv-ov-card hv-ov-heat-card">
      <CardHead title={t('overview.heat')} sub={t('overview.heat.sub')} />
      <div className="hv-ov-heat-wrap">
        <div className="hv-ov-heat-weekdays" aria-hidden="true">
          {WEEKDAYS.map(day => <span key={day} data-w={day}>{t(`weekday.${day}`)}</span>)}
        </div>
        <div className="hv-ov-heat-body">
          <div className="hv-ov-heat-months" aria-hidden="true">
            {columns.map((column, index) => (
              <span key={`${column.month}-${index}`}>{column.showMonth ? t(`month.${Number(column.month.slice(5))}`) : ''}</span>
            ))}
          </div>
          <div className="hv-ov-heat-grid" ref={grid} role="group" aria-label={t('overview.heat')} onKeyDown={onKeyDown}>
            {columns.map((column, columnIndex) => (
              <div key={`col-${columnIndex}`} className="hv-ov-heat-col">
                {column.cells.map((cell, row) => {
                  const slot = columnIndex * 7 + row
                  if (cell === null) return <span key={`gap-${slot}`} className="hv-ov-heatcell is-empty" aria-hidden="true" />
                  const index = order.get(cell.date) ?? slot
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      data-heat-index={index}
                      tabIndex={index === active ? 0 : -1}
                      className={`hv-ov-heatcell is-${heatLevel(cell.outTokens, max)}`}
                      aria-label={cellLabel(cell, t)}
                      title={plural(t, 'overview.heat.cell', cell.toolCalls, {
                        date: cell.date, weekday: t(`weekday.${weekdayOf(cell.date) + 1}`),
                        honey: formatInt(cell.outTokens), tools: cell.toolCalls,
                      })}
                      onFocus={() => setActive(index)}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="hv-ov-heat-note">
        {data.heatmapMeta === undefined
          ? t('overview.heat.fixed')
          : t('overview.heat.range', { from: monthDayOf(data.heatmapMeta.start), to: monthDayOf(data.heatmapMeta.end) })}
      </div>
      <div className="hv-ov-heat-summary">
        {activeDays > 0 && peak !== undefined
          ? plural(t, 'overview.heat.summary', activeDays, { days: activeDays, date: monthDayOf(peak.date), honey: formatCompact(peak.outTokens) })
          : t('overview.heat.empty')}
      </div>
      <div className="hv-ov-heat-foot" aria-hidden="true">
        <span>{t('overview.heat.less')}</span>
        <span className="hv-ov-heat-scale">{[0, 1, 2, 3, 4].map(level => <i key={level} className={`is-${level}`} />)}</span>
        <span>{t('overview.heat.more')}</span>
      </div>
    </article>
  )
}
