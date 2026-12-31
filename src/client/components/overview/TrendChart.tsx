import { Fragment, createElement as h } from 'react'
import type { HiveOverviewResult } from '../../../shared/overview'
import type { Translate } from '../../model'
import { formatCompact, formatInt } from '../../utils'
import { plural } from '../../i18n'
import { monthDayOf } from './model'
import { CardHead } from './glyphs'

interface TrendPoint {
  key: string
  label: string
  full: string
  outTokens: number
  toolCalls: number
  hives: number
}

function shortMonth(key: string, t: Translate): string {
  const [, month] = key.split('-')
  return t(`month.${Number(month)}`)
}

function trendOf(data: HiveOverviewResult, t: Translate): TrendPoint[] {
  if (data.range === 'all') {
    return data.months.map(month => ({
      key: month.month,
      label: shortMonth(month.month, t),
      full: month.month,
      outTokens: month.outTokens,
      toolCalls: month.toolCalls,
      hives: month.hives,
    }))
  }
  return data.days.map(day => ({
    key: day.date,
    label: monthDayOf(day.date),
    full: day.date,
    outTokens: day.outTokens,
    toolCalls: day.toolCalls,
    hives: day.hives,
  }))
}

/** Bar chart plus a text/table alternative behind the card head. */
export function TrendChart({ data, t }: { data: HiveOverviewResult; t: Translate }) {
  const trend = trendOf(data, t)
  const max = Math.max(1, ...trend.map(point => point.outTokens))
  const empty = trend.length === 0 || trend.every(point => point.outTokens === 0)
  // Keep the axis readable: show every point on short ranges, otherwise four
  // evenly spaced dates. Bars keep the full resolution for hover tooltips.
  const labelIndexes = trend.length <= 4
    ? trend.map((_, index) => index)
    : [...new Set([0, Math.round((trend.length - 1) / 3), Math.round((trend.length - 1) * 2 / 3), trend.length - 1])]
  const labelPoints = labelIndexes.map(index => trend[index] as TrendPoint)
  return (
    <article className="hv-ov-card hv-ov-trend-card">
      <CardHead title={t('overview.trend')} sub={data.range === 'all' ? t('overview.trend.subAll') : t('overview.trend.sub')}>
        <span className="hv-ov-legend"><i aria-hidden="true" />{t('overview.trend.legend')}</span>
      </CardHead>
      {empty ? (
        <p className="hv-ov-cardempty">{t('overview.trend.empty')}</p>
      ) : (
        <>
          <div className={`hv-ov-trend${trend.length <= 3 ? ' is-sparse' : ''}`} role="img"
            aria-label={t('overview.trend.aria', { peak: formatCompact(max), total: formatCompact(data.totals.outTokens) })}>
            {trend.map(point => {
              const height = point.outTokens > 0 ? Math.max(3, point.outTokens / max * 100) : 0
              return (
                <div key={point.key} className={`hv-ov-trend-col${point.outTokens === max && point.outTokens > 0 ? ' is-peak' : ''}`}
                  title={plural(t, 'overview.trend.tooltip', point.hives, { date: point.full, honey: formatInt(point.outTokens), tools: plural(t, 'overview.tools.count', point.toolCalls), hives: point.hives })}>
                  <div className="hv-ov-trend-plot"><i style={{ height: `${height}%` }} /></div>
                </div>
              )
            })}
          </div>
          <div className="hv-ov-trend-axis" aria-hidden="true">
            {labelPoints.map(point => <span key={point.key}>{point.label}</span>)}
          </div>
          <div className="hv-ov-trend-foot">
            <span>{t('overview.trend.peak', { value: formatCompact(max) })}</span>
            <span>{t('overview.trend.total', { value: formatCompact(data.totals.outTokens) })}</span>
          </div>
          <details className="hv-ov-table">
            <summary>{t('overview.trend.table')}</summary>
            <table>
              <caption>{t('overview.trend.tableCaption')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('overview.trend.col.date')}</th>
                  <th scope="col">{t('overview.kpi.honey.unit')}</th>
                  <th scope="col">{t('overview.kpi.tools.unit')}</th>
                  <th scope="col">{t('overview.kpi.hives.unit')}</th>
                </tr>
              </thead>
              <tbody>
                {trend.slice(-31).map(point => (
                  <tr key={point.key}>
                    <th scope="row">{point.full}</th>
                    <td>{formatInt(point.outTokens)}</td>
                    <td>{formatInt(point.toolCalls)}</td>
                    <td>{formatInt(point.hives)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </article>
  )
}
