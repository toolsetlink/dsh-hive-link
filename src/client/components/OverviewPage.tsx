import { Fragment, createElement as h, useEffect, useRef, useState, type ReactNode } from 'react'
import type { HiveOverviewDayPoint, HiveOverviewHive, HiveOverviewMonthPoint, HiveOverviewResult, OverviewRange } from '../../shared/overview'
import type { Translate } from '../model'
import { apiUrl } from '../api'
import { formatCompact, formatInt } from '../utils'
import { EYEBROW, plural } from '../i18n'
import { IconArrow } from '../icons'
import { GardenMark } from './GardenView'

const ranges: readonly OverviewRange[] = ['7d', '30d', 'all']

export interface OverviewPageProps {
  t: Translate
  openSession?: (sessionId: string) => void
  backToConversation?: () => void
  /** Supplied by render tests; the running page fetches the overview route. */
  initialData?: HiveOverviewResult
}

type GlyphName = 'hives' | 'workers' | 'honey' | 'tools' | 'files' | 'refresh'

function Glyph({ name }: { name: GlyphName }) {
  const paths: Record<GlyphName, ReactNode> = {
    hives: <><path d="M12 3 4.5 7.2v8.6L12 20l7.5-4.2V7.2L12 3Z"/><path d="M12 9.2 8.8 11v3.8l3.2 1.8 3.2-1.8V11L12 9.2Z"/></>,
    workers: <><path d="M5 10c1.7-2.6 4-3.5 6.4-3.5V4.6M19 10c-1.7-2.6-4-3.5-6.4-3.5"/><rect x="8" y="9" width="8" height="9" rx="4"/><path d="M9.3 12.2h5.4M9.5 15.3h5M12 9V7.2M5.5 15.5 3 16.8M18.5 15.5l2.5 1.3"/></>,
    honey: <><path d="M8 4h8M9 4v2.2M15 4v2.2"/><path d="M7.5 8.6c0-1.2 1-2.2 2.2-2.2h4.6c1.2 0 2.2 1 2.2 2.2V18c0 1.2-1 2.2-2.2 2.2H9.7c-1.2 0-2.2-1-2.2-2.2V8.6Z"/><path d="M8.2 12.5c2.5-1 5.1-1 7.6 0M8.2 16.5c2.5-1 5.1-1 7.6 0"/></>,
    tools: <><path d="M14.5 5.2a4 4 0 0 0-5.1 5.1L4 15.7 6.3 18l5.4-5.4a4 4 0 0 0 5.1-5.1l-2.4 1.4-2-2 2.1-1.7Z"/><path d="m13.8 13.8 5.7 5.7"/></>,
    files: <><circle cx="12" cy="12" r="2.1"/><path d="M12 4.2c1.9 1 2 3.1 2.1 4.5M19.3 8.6c-.3 2.3-2 3.2-3.4 3.5M19.2 15.5c-2 1.2-3.8.4-4.9-.8M12 19.8c-1.9-1-2-3.1-2.1-4.5M4.7 15.4c.3-2.3 2-3.2 3.4-3.5M4.8 8.5c2-1.2 3.8-.4 4.9.8"/></>,
    refresh: <><path d="M19 8.5A7.6 7.6 0 0 0 5.4 7M5 4.5V8h3.5M5 15.5A7.6 7.6 0 0 0 18.6 17M19 19.5V16h-3.5"/></>,
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
  )
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function shortDate(key: string): string {
  const [, month, day] = key.split('-')
  return `${Number(month)}/${Number(day)}`
}

function shortMonth(key: string, t: Translate): string {
  const [, month] = key.split('-')
  return t(`month.${Number(month)}`)
}

function clockOf(time: number): string {
  const date = new Date(time)
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

function whenOf(time: number, now: number): string {
  const date = new Date(time)
  const today = new Date(now)
  if (date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth() && date.getDate() === today.getDate()) {
    return clockOf(time)
  }
  return `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${clockOf(time)}`
}

function projectName(label: string | undefined, t: Translate): string {
  return label === undefined || label === '' ? t('overview.noWorkspace') : label
}

function hiveTitle(hive: HiveOverviewHive, t: Translate): string {
  return hive.title.trim() === '' ? t('overview.untitled') : hive.title
}

function heatLevel(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0
  return Math.max(1, Math.min(4, Math.ceil(Math.sqrt(value / max) * 4)))
}

type TrendPoint = { key: string; label: string; full: string; outTokens: number; toolCalls: number; hives: number }

function dailyTrend(days: readonly HiveOverviewDayPoint[]): TrendPoint[] {
  return days.map(day => ({
    key: day.date,
    label: shortDate(day.date),
    full: day.date,
    outTokens: day.outTokens,
    toolCalls: day.toolCalls,
    hives: day.hives,
  }))
}

function monthlyTrend(months: readonly HiveOverviewMonthPoint[], t: Translate): TrendPoint[] {
  return months.map(month => ({
    key: month.month,
    label: shortMonth(month.month, t),
    full: month.month,
    outTokens: month.outTokens,
    toolCalls: month.toolCalls,
    hives: month.hives,
  }))
}

async function requestOverview(range: OverviewRange, refresh: boolean, signal: AbortSignal): Promise<HiveOverviewResult> {
  const response = await fetch(apiUrl('overview'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ range, refresh }),
    signal,
  })
  if (!response.ok) throw new Error(`Overview request failed (${response.status})`)
  return await response.json() as HiveOverviewResult
}

export function OverviewPage({ t, openSession, backToConversation, initialData }: OverviewPageProps) {
  const [range, setRange] = useState<OverviewRange>('30d')
  const [data, setData] = useState<HiveOverviewResult | null>(initialData ?? null)
  const [loading, setLoading] = useState(initialData === undefined)
  const [error, setError] = useState<string | null>(null)
  const [generation, setGeneration] = useState(0)
  const forceNext = useRef(false)
  const requestSequence = useRef(0)

  useEffect(() => {
    let disposed = false
    let timer = 0
    const controller = new AbortController()
    const sequence = ++requestSequence.current
    const force = forceNext.current
    forceNext.current = false
    setError(null)
    setLoading(true)
    setData(current => current !== null && current.range === range ? current : null)

    async function poll(nextForce: boolean, attempt = 0): Promise<void> {
      try {
        const next = await requestOverview(range, nextForce, controller.signal)
        if (disposed || sequence !== requestSequence.current) return
        setData(previous => {
          if (previous !== null && previous.range === next.range && next.warming
            && next.totals.sessions === 0 && previous.totals.sessions > 0) {
            return { ...previous, warming: true }
          }
          // A poll that saw no new scan must not re-render the whole page.
          if (previous !== null && previous.range === next.range
            && previous.generatedAt === next.generatedAt && previous.scanned === next.scanned) {
            return previous
          }
          return next
        })
        setError(null)
        setLoading(false)
        if (next.warming || next.scanned < next.total) {
          // Warming polls back off (1.5s → 3s → 6s → 12s, capped at 15s) so a
          // long scan does not hammer the host six times in the first seconds.
          const delay = Math.min(15000, 1500 * 2 ** attempt)
          timer = window.setTimeout(() => { void poll(false, attempt + 1) }, delay)
        }
      } catch (cause) {
        if (disposed || controller.signal.aborted || sequence !== requestSequence.current) return
        setError(cause instanceof Error ? cause.message : 'overview request failed')
        setLoading(false)
      }
    }

    void poll(force)
    return () => {
      disposed = true
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [range, generation])

  const refresh = (): void => {
    if (loading || data?.warming) return
    forceNext.current = true
    setGeneration(value => value + 1)
  }
  const retry = (): void => {
    forceNext.current = true
    setGeneration(value => value + 1)
  }

  const busy = loading || data?.warming === true
  const progress = data !== null && data.total > 0 ? Math.min(100, Math.round(data.scanned / data.total * 100)) : 0
  const trend = data === null ? [] : data.range === 'all' ? monthlyTrend(data.months, t) : dailyTrend(data.days)
  const trendMax = Math.max(1, ...trend.map(point => point.outTokens))
  const heatMax = data === null ? 1 : Math.max(1, ...data.heatmap.map(cell => cell.outTokens))
  const heatActive = data?.heatmap.filter(cell => cell.outTokens > 0).length ?? 0
  const heatPeak = data?.heatmap.reduce((best, cell) => cell.outTokens > best.outTokens ? cell : best, { date: '', outTokens: 0, toolCalls: 0, hives: 0 })
  const rangeLabel = (value: OverviewRange): string => t(`overview.range.${value}`)
  const totalSessions = data?.totals.sessions ?? 0
  const hasData = data !== null && totalSessions > 0
  const ready = data !== null && !data.warming && data.scanned >= data.total
  const refreshingInBackground = data !== null && data.warming && data.total > 0 && data.scanned >= data.total
  const firstWarm = data !== null && data.warming && data.totals.sessions === 0
  const errorText = error ?? (data?.lastError !== undefined && data.total === 0 ? data.lastError : null)

  return (
    <section className="hv-ov" aria-label={t('overview.title')} aria-busy={busy || undefined}>
      <div className="hv-ov-inner">
        <header className="hv-ov-head">
          <div className="hv-ov-headcopy">
            <div className="hv-ov-eyebrow"><GardenMark size={20} /><span>{EYEBROW.overview}</span></div>
            <h1 className="hv-ov-title">{t('overview.title')}</h1>
            <p className="hv-ov-lead">{t('overview.lead')}</p>
          </div>
          <div className="hv-ov-actions">
            <div className="hv-ov-ranges" role="group" aria-label={t('overview.range')}>
              {ranges.map(value => (
                <button key={value} type="button" className={`hv-ov-range${range === value ? ' is-active' : ''}`}
                  aria-pressed={range === value} onClick={() => setRange(value)}>
                  {rangeLabel(value)}
                </button>
              ))}
            </div>
            <button type="button" className="hv-ov-action" onClick={refresh} disabled={busy} aria-label={t('overview.refresh')}>
              <span className={busy ? 'hv-ov-spin' : undefined}><Glyph name="refresh" /></span>
              <span>{busy ? t('overview.refreshing') : t('overview.refresh')}</span>
            </button>
            {backToConversation !== undefined ? (
              <button type="button" className="hv-ov-action is-back" onClick={backToConversation}>
                <IconArrow size={15} /><span>{t('overview.back')}</span>
              </button>
            ) : null}
          </div>
        </header>

        <div className="hv-ov-status" aria-live="polite">
          {data?.warming ? (
            <>
              <span className="hv-ov-status-dot is-live" aria-hidden="true" />
              <span>{data.total === 0
                ? t('overview.warmingStart')
                : refreshingInBackground
                  ? plural(t, 'overview.ready', data.scanned)
                  : t('overview.warming', { done: data.scanned, total: data.total })}</span>
              {data.total > 0 && !refreshingInBackground ? <span className="hv-ov-progress" aria-hidden="true"><i style={{ width: `${progress}%` }} /></span> : null}
              {refreshingInBackground ? <span>{t('overview.refreshing')}</span> : null}
            </>
          ) : data !== null && data.total > 0 ? (
            <>
              <span className="hv-ov-status-dot" aria-hidden="true" />
              <span>{plural(t, 'overview.ready', data.scanned)}</span>
              {data.generatedAt > 0 ? <span>{t('overview.updated', { time: clockOf(data.generatedAt) })}</span> : null}
              {data.failed > 0 ? <span className="hv-ov-status-warn">{plural(t, 'overview.failed', data.failed)}</span> : null}
              {data.truncated ? <span className="hv-ov-status-warn">{t('overview.coverageLimited')}</span> : null}
              {data.stalledSessions > 0 ? <span className="hv-ov-status-warn">{plural(t, 'overview.stalled', data.stalledSessions)}</span> : null}
            </>
          ) : null}
        </div>

        {errorText !== null && data === null ? (
          <div className="hv-ov-error" role="alert">
            <strong>{t('state.overviewError')}</strong>
            <details className="hv-ov-details">
              <summary>{t('state.details')}</summary>
              <p>{errorText}</p>
            </details>
            <button type="button" className="hv-ov-retry" onClick={retry}>{t('state.retry')}</button>
          </div>
        ) : data === null ? (
          <div className="hv-ov-loading" role="status">
            <span className="hv-ov-loading-mark" aria-hidden="true"><GardenMark size={36} /></span>
            <strong>{t('overview.loading')}</strong>
            <span>{t('overview.loadingHint')}</span>
          </div>
        ) : (
          <>
            {errorText !== null ? (
              <div className="hv-ov-warn" role="status">
                <span>{t('state.overviewError')}</span>
                <details className="hv-ov-details">
                  <summary>{t('state.details')}</summary>
                  <p>{errorText}</p>
                </details>
                <button type="button" className="hv-ov-retry" onClick={retry}>{t('state.retry')}</button>
              </div>
            ) : null}

            {!firstWarm ? <div className="hv-ov-kpis">
              <Kpi icon="hives" label={t('overview.kpi.hives')} value={formatInt(data.totals.hives)} unit={t('overview.kpi.hives.unit')}
                sub={plural(t, 'overview.kpi.hives.sub', data.totals.workers, { workers: data.totals.workers })} tone="gold" />
              <Kpi icon="workers" label={t('overview.kpi.workers')} value={formatInt(data.totals.workers)} unit={t('overview.kpi.workers.unit')}
                sub={t('overview.kpi.workers.sub')} tone="green" />
              <Kpi icon="honey" label={t('overview.kpi.honey')} value={formatCompact(data.totals.outTokens)} unit={t('overview.kpi.honey.unit')}
                sub={t('overview.kpi.honey.sub', { jars: formatInt(data.totals.honeyJars) })} tone="gold" />
              <Kpi icon="tools" label={t('overview.kpi.tools')} value={formatCompact(data.totals.toolCalls)} unit={t('overview.kpi.tools.unit')}
                sub={t('overview.kpi.tools.sub', { rate: `${data.totals.toolSuccessRate.toFixed(1)}%` })} tone="blue" />
              <Kpi icon="files" label={t('overview.kpi.files')} value={formatInt(data.totals.filesTouched)} unit={t('overview.kpi.files.unit')}
                sub={t('overview.kpi.files.sub', { n: formatInt(data.totals.writeOps) })} tone="rose" />
            </div> : null}

            {firstWarm ? (
              <div className="hv-ov-loading" role="status">
                <span className="hv-ov-loading-mark" aria-hidden="true"><GardenMark size={36} /></span>
                <strong>{t('overview.warmingStart')}</strong>
                <span>{data.total > 0 ? t('overview.warming', { done: data.scanned, total: data.total }) : t('overview.loadingHint')}</span>
                {data.total > 0 ? <span className="hv-ov-progress" aria-hidden="true"><i style={{ width: `${progress}%` }} /></span> : null}
              </div>
            ) : !hasData && ready ? (
              <div className="hv-ov-empty">
                <span aria-hidden="true"><GardenMark size={36} /></span>
                <strong>{t('overview.empty')}</strong>
                <p>{t('overview.emptyHint')}</p>
                {backToConversation !== undefined ? (
                  <button type="button" className="hv-ov-action is-back" onClick={backToConversation}>
                    <IconArrow size={15} /><span>{t('state.openSession')}</span>
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="hv-ov-grid">
                <article className="hv-ov-card hv-ov-trend-card">
                  <CardHead title={t('overview.trend')} sub={data.range === 'all' ? t('overview.trend.subAll') : t('overview.trend.sub')}>
                    <span className="hv-ov-legend"><i aria-hidden="true" />{t('overview.trend.legend')}</span>
                  </CardHead>
                  {trend.length === 0 || trendMax <= 1 && trend.every(point => point.outTokens === 0) ? (
                    <p className="hv-ov-cardempty">{t('overview.trend.empty')}</p>
                  ) : (
                    <>
                      <div className={`hv-ov-trend${trend.length <= 3 ? ' is-sparse' : ''}`} role="img" aria-label={t('overview.trend.aria', { peak: formatCompact(trendMax), total: formatCompact(data.totals.outTokens) })}>
                        {trend.map((point, index) => {
                          const height = point.outTokens > 0 ? Math.max(3, point.outTokens / trendMax * 100) : 0
                          const showLabel = trend.length <= 10 || index === 0 || index === trend.length - 1 || index % Math.ceil(trend.length / 7) === 0
                          return (
                            <div key={point.key} className={`hv-ov-trend-col${point.outTokens === trendMax && point.outTokens > 0 ? ' is-peak' : ''}`}
                              title={plural(t, 'overview.trend.tooltip', point.hives, { date: point.full, honey: formatInt(point.outTokens), tools: point.toolCalls, hives: point.hives })}>
                              <div className="hv-ov-trend-plot"><i style={{ height: `${height}%` }} /></div>
                              <span className="hv-ov-trend-label">{showLabel ? point.label : ''}</span>
                            </div>
                          )
                        })}
                      </div>
                      <div className="hv-ov-trend-foot">
                        <span>{t('overview.trend.peak', { value: formatCompact(trendMax) })}</span>
                        <span>{t('overview.trend.total', { value: formatCompact(data.totals.outTokens) })}</span>
                      </div>
                    </>
                  )}
                </article>

                <article className="hv-ov-card hv-ov-tools-card">
                  <CardHead title={t('overview.tools')} sub={t('overview.tools.sub')} />
                  {data.tools.length === 0 ? <p className="hv-ov-cardempty">{t('overview.tools.empty')}</p> : (
                    <ol className="hv-ov-ranks">
                      {data.tools.map(tool => (
                        <li key={tool.name} className="hv-ov-rank">
                          <div className="hv-ov-rank-head">
                            <span className="hv-ov-rank-name" title={tool.name}>{tool.name}</span>
                            <span className="hv-ov-rank-num">{plural(t, 'overview.tools.count', tool.calls, { n: formatCompact(tool.calls) })}</span>
                          </div>
                          <div className="hv-ov-track" aria-hidden="true"><i style={{ width: `${Math.max(4, tool.share * 100)}%` }} /></div>
                          {tool.errors > 0 ? <span className="hv-ov-rank-err">{plural(t, 'overview.tools.error', tool.errors)}</span> : null}
                        </li>
                      ))}
                    </ol>
                  )}
                </article>

                <article className="hv-ov-card hv-ov-heat-card">
                  <CardHead title={t('overview.heat')} sub={t('overview.heat.sub')} />
                  <div className="hv-ov-heat" aria-label={t('overview.heat')}>
                    {data.heatmap.map(cell => (
                      <span key={cell.date} className={`hv-ov-heatcell is-${heatLevel(cell.outTokens, heatMax)}`} role="img"
                        aria-label={plural(t, 'overview.heat.cell', cell.toolCalls, { date: cell.date, honey: formatCompact(cell.outTokens), tools: cell.toolCalls })}
                        title={plural(t, 'overview.heat.cell', cell.toolCalls, { date: cell.date, honey: formatInt(cell.outTokens), tools: cell.toolCalls })} />
                    ))}
                  </div>
                  <div className="hv-ov-heat-summary">
                    {heatActive > 0 && heatPeak !== undefined
                      ? plural(t, 'overview.heat.summary', heatActive, { days: heatActive, date: shortDate(heatPeak.date), honey: formatCompact(heatPeak.outTokens) })
                      : t('overview.heat.empty')}
                  </div>
                  <div className="hv-ov-heat-foot" aria-hidden="true">
                    <span>{t('overview.heat.less')}</span>
                    <span className="hv-ov-heat-scale">{[0, 1, 2, 3, 4].map(level => <i key={level} className={`is-${level}`} />)}</span>
                    <span>{t('overview.heat.more')}</span>
                  </div>
                </article>

                <article className="hv-ov-card hv-ov-files-card">
                  <CardHead title={t('overview.files')} sub={t('overview.files.sub')} />
                  {data.files.length === 0 ? <p className="hv-ov-cardempty">{t('overview.files.empty')}</p> : (
                    <ol className="hv-ov-files">
                      {data.files.map(file => (
                        <li key={file.path} className="hv-ov-file" title={file.path}>
                          <span className="hv-ov-file-glyph" aria-hidden="true"><Glyph name="files" /></span>
                          <span className="hv-ov-file-copy">
                            <strong>{file.name}</strong>
                            <span>{file.path}</span>
                          </span>
                          <span className="hv-ov-file-counts">
                            <span>{t('overview.files.reads', { n: file.reads })}</span>
                            <span className="is-write">{t('overview.files.writes', { n: file.writes })}</span>
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </article>

                <article className="hv-ov-card hv-ov-hives-card">
                  <CardHead title={t('overview.hives')} sub={t('overview.hives.sub')} />
                  {data.hives.length === 0 ? <p className="hv-ov-cardempty">{t('overview.hives.empty')}</p> : (
                    <ol className="hv-ov-hives">
                      {data.hives.map((hive, index) => (
                        <li key={hive.id}>
                          <button type="button" className="hv-ov-hive" onClick={() => openSession?.(hive.id)} disabled={openSession === undefined}>
                            <span className="hv-ov-hive-rank" aria-hidden="true">{pad2(index + 1)}</span>
                            <span className="hv-ov-hive-main">
                              <span className="hv-ov-hive-titleline">
                                <strong>{hiveTitle(hive, t)}</strong>
                                <em className={`hv-ov-chip${hive.isWorker ? ' is-worker' : ''}`}>{hive.isWorker ? t('overview.worker') : t('overview.queen')}</em>
                              </span>
                              <span className="hv-ov-hive-meta">
                                {t('overview.hive.meta', { project: projectName(hive.cwd?.split('/').filter(Boolean).at(-1), t), time: whenOf(hive.updatedAt, Date.now()), turns: hive.turns })}
                              </span>
                            </span>
                            <span className="hv-ov-hive-metrics">
                              <strong>+{formatCompact(hive.outTokens)}</strong>
                              <span>
                                {plural(t, 'overview.hive.tools', hive.toolCalls)}
                                {hive.toolErrors > 0 ? ` · ${plural(t, 'overview.hive.errors', hive.toolErrors)}` : ''}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ol>
                  )}
                </article>

                <article className="hv-ov-card hv-ov-projects-card">
                  <CardHead title={t('overview.projects')} sub={t('overview.projects.sub')} />
                  {data.projects.length === 0 ? <p className="hv-ov-cardempty">{t('overview.projects.empty')}</p> : (
                    <ol className="hv-ov-projects">
                      {data.projects.map(project => {
                        const maxOut = Math.max(1, ...data.projects.map(item => item.outTokens))
                        return (
                          <li key={project.cwd} className="hv-ov-project">
                            <div className="hv-ov-project-head">
                              <strong title={project.cwd}>{projectName(project.label, t)}</strong>
                              <span>{formatCompact(project.outTokens)}</span>
                            </div>
                            <div className="hv-ov-track" aria-hidden="true"><i style={{ width: `${Math.max(4, project.outTokens / maxOut * 100)}%` }} /></div>
                            <span className="hv-ov-project-meta">
                              {t('overview.projects.meta', {
                                hives: plural(t, 'overview.projects.hives', project.hives, { hives: project.hives }),
                                workers: plural(t, 'overview.projects.workers', project.workers, { workers: project.workers }),
                              })}
                            </span>
                          </li>
                        )
                      })}
                    </ol>
                  )}
                </article>
              </div>
            )}

            <footer className="hv-ov-foot">
              <span>{t('overview.note')}</span>
              {data.generatedAt > 0 ? <span>{t('overview.updated', { time: clockOf(data.generatedAt) })}</span> : null}
            </footer>
          </>
        )}
      </div>
    </section>
  )
}

function Kpi({ icon, label, value, unit, sub, tone }: {
  icon: GlyphName
  label: string
  value: string
  unit: string
  sub: string
  tone: 'gold' | 'green' | 'blue' | 'rose'
}) {
  return (
    <div className={`hv-ov-kpi is-${tone}`}>
      <div className="hv-ov-kpi-head"><span className="hv-ov-kpi-icon"><Glyph name={icon} /></span><span>{label}</span></div>
      <div className="hv-ov-kpi-value"><strong>{value}</strong><span>{unit}</span></div>
      <div className="hv-ov-kpi-sub">{sub}</div>
    </div>
  )
}

function CardHead({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) {
  return (
    <header className="hv-ov-cardhead">
      <div>
        <h2>{title}</h2>
        <p>{sub}</p>
      </div>
      {children}
    </header>
  )
}
