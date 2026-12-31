import type { HiveOverviewHeatCell } from '../../../shared/overview'
import type { Translate } from '../../model'

/** Percentage change between the current and the previous period. */
export type DeltaKind = 'up' | 'down' | 'flat' | 'new' | 'none'

export interface Delta {
  kind: DeltaKind
  /** Signed display text: `+12.4%`, `−4.0%`, `0%`, `新增`, `—`. */
  text: string
}

/**
 * Direction-only delta. Values under 0.05% read as 0%, 0.05–9.95% keeps one
 * decimal and 10%+ rounds to a whole number. A previous period of zero is
 * "new" rather than a fake infinity, and no previous data is not 0%.
 */
export function deltaOf(current: number, previous: number | undefined): Delta {
  if (previous === undefined) return { kind: 'none', text: '—' }
  if (previous <= 0 && current <= 0) return { kind: 'flat', text: '0%' }
  if (previous <= 0) return { kind: 'new', text: '+' }
  const change = (current - previous) / previous * 100
  if (Math.abs(change) < 0.05) return { kind: 'flat', text: '0%' }
  const magnitude = Math.abs(change) >= 9.95 ? String(Math.round(Math.abs(change))) : Math.abs(change).toFixed(1)
  return { kind: change > 0 ? 'up' : 'down', text: `${change > 0 ? '+' : '−'}${magnitude}%` }
}

/** `较前 7 天` / `较前 30 天`; empty for the all-time range. */
export function compareLabelOf(range: string, t: Translate): string {
  if (range === '7d') return t('overview.delta.vs7')
  if (range === '30d') return t('overview.delta.vs30')
  return ''
}

export function heatLevel(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0
  return Math.max(1, Math.min(4, Math.ceil(Math.sqrt(value / max) * 4)))
}

export interface HeatColumn {
  /** YYYY-MM keys in order; the first column carries the month label. */
  cells: (HiveOverviewHeatCell | null)[]
  month: string
  showMonth: boolean
}

function dayOf(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** Row index 0 = Monday … 6 = Sunday. */
export function weekdayOf(key: string): number {
  return (dayOf(key).getDay() + 6) % 7
}

/**
 * Lay the heat cells out as week columns with a Monday-first weekday row, so a
 * cell can be located by week and weekday. Missing leading days stay null.
 */
export function heatGrid(cells: readonly HiveOverviewHeatCell[]): HeatColumn[] {
  const first = cells[0]
  if (first === undefined) return []
  const start = dayOf(first.date)
  const leading = weekdayOf(first.date)
  const columns: HeatColumn[] = []
  let index = -leading
  while (index < cells.length) {
    const columnCells: (HiveOverviewHeatCell | null)[] = []
    for (let row = 0; row < 7; row += 1) {
      const absolute = index + row
      columnCells.push(absolute < 0 || absolute >= cells.length ? null : cells[absolute] ?? null)
    }
    const anchor = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)
    const month = `${anchor.getFullYear()}-${String(anchor.getMonth() + 1).padStart(2, '0')}`
    columns.push({ cells: columnCells, month, showMonth: false })
    index += 7
  }
  let previous = ''
  for (const column of columns) {
    if (column.month !== previous) {
      column.showMonth = true
      previous = column.month
    }
  }
  return columns
}

/** `src/client` style tail for the secondary path line. */
export function pathTail(path: string, segments = 2): string {
  const parts = path.split(/[\\/]+/).filter(Boolean)
  return parts.slice(-segments).join(' / ')
}

/** Format a date key as `12-31` for compact captions. */
export function monthDayOf(key: string): string {
  const date = dayOf(key)
  return `${date.getMonth() + 1}-${String(date.getDate()).padStart(2, '0')}`
}
