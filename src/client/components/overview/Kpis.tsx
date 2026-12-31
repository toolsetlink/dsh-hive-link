import { createElement as h } from 'react'
import type { HiveOverviewResult } from '../../../shared/overview'
import type { Translate } from '../../model'
import { formatCompact, formatInt } from '../../utils'
import { plural } from '../../i18n'
import { compareLabelOf, deltaOf, type Delta } from './model'
import { Glyph, type GlyphName } from './glyphs'

function DeltaRow({ delta, range, t }: { delta: Delta; range: string; t: Translate }) {
  if (range === 'all') return null
  const suffix = compareLabelOf(range, t)
  if (delta.kind === 'none') {
    return <div className="hv-ov-kpi-delta is-none">{t('overview.delta.noData')}</div>
  }
  const arrow = delta.kind === 'up' ? '▲' : delta.kind === 'down' ? '▼' : delta.kind === 'new' ? '▲' : '—'
  const text = delta.kind === 'new' ? t('overview.delta.new') : delta.text
  return (
    <div className={`hv-ov-kpi-delta is-${delta.kind}`}>
      <span aria-hidden="true">{arrow}</span>
      <b>{text}</b>
      {suffix === '' ? null : <span>{suffix}</span>}
    </div>
  )
}

function Kpi({ icon, label, value, unit, sub, tone, delta, range, t }: {
  icon: GlyphName
  label: string
  value: string
  unit: string
  sub?: string
  tone: 'gold' | 'green' | 'blue' | 'rose'
  delta: Delta
  range: string
  t: Translate
}) {
  return (
    <div className={`hv-ov-kpi is-${tone}`}>
      <div className="hv-ov-kpi-head"><span className="hv-ov-kpi-icon"><Glyph name={icon} /></span><span>{label}</span></div>
      <div className="hv-ov-kpi-value"><strong>{value}</strong><span>{unit}</span></div>
      {sub === undefined ? null : <div className="hv-ov-kpi-sub">{sub}</div>}
      <DeltaRow delta={delta} range={range} t={t} />
    </div>
  )
}

/**
 * Four KPIs with a previous-period delta. Workers folded into the hive card:
 * under the 0.7.0 counting rule sub-agent runs belong to their main session, so
 * a separate worker KPI would double-count the same work.
 */
export function OverviewKpis({ data, t }: { data: HiveOverviewResult; t: Translate }) {
  const previous = data.prevTotals
  const range = data.range
  return (
    <div className="hv-ov-kpis">
      <Kpi icon="hives" label={t('overview.kpi.hives')} value={formatInt(data.totals.hives)} unit={t('overview.kpi.hives.unit')}
        sub={data.totals.workers > 0
          ? plural(t, 'overview.kpi.hives.sub', data.totals.workers, { workers: data.totals.workers })
          : undefined}
        tone="gold" delta={deltaOf(data.totals.hives, previous?.hives)} range={range} t={t} />
      <Kpi icon="honey" label={t('overview.kpi.honey')} value={formatCompact(data.totals.outTokens)} unit={t('overview.kpi.honey.unit')}
        sub={t('overview.kpi.honey.sub', { jars: formatInt(data.totals.honeyJars) })}
        tone="gold" delta={deltaOf(data.totals.outTokens, previous?.outTokens)} range={range} t={t} />
      <Kpi icon="tools" label={t('overview.kpi.tools')} value={formatCompact(data.totals.toolCalls)} unit={t('overview.kpi.tools.unit')}
        sub={t('overview.kpi.tools.sub', { rate: `${data.totals.toolSuccessRate.toFixed(1)}%` })}
        tone="blue" delta={deltaOf(data.totals.toolCalls, previous?.toolCalls)} range={range} t={t} />
      <Kpi icon="files" label={t('overview.kpi.files')} value={formatInt(data.totals.filesTouched)} unit={t('overview.kpi.files.unit')}
        sub={t('overview.kpi.files.sub', { n: formatInt(data.totals.writeOps) })}
        tone="rose" delta={deltaOf(data.totals.filesTouched, previous?.filesTouched)} range={range} t={t} />
    </div>
  )
}
