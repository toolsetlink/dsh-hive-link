import { Fragment, createElement as h, useMemo, useState } from 'react'
import type { HiveOverviewResult, OverviewRange } from '../../shared/overview'
import type { Translate } from '../model'
import { EYEBROW, plural } from '../i18n'
import { IconArrow } from '../icons'
import { GardenMark } from './GardenView'
import { Glyph } from './overview/glyphs'
import { OverviewKpis } from './overview/Kpis'
import { TrendChart } from './overview/TrendChart'
import { Heatmap } from './overview/Heatmap'
import { FilesCard, ProjectsCard, ToolsCard } from './overview/TopList'
import { HiveList } from './overview/HiveList'
import { useOverviewQuery } from './overview/useOverviewQuery'

const ranges: readonly OverviewRange[] = ['7d', '30d', 'all']

export interface OverviewPageProps {
  t: Translate
  openSession?: (sessionId: string) => void
  backToConversation?: () => void
  /** Supplied by render tests; the running page fetches the overview route. */
  initialData?: HiveOverviewResult
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function clockOf(time: number): string {
  const date = new Date(time)
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

/**
 * Colony overview shell: header and range controls, the three data states, then
 * the cards in DOM order. Fetching, aggregation shapes and the individual cards
 * live in `./overview/` so each piece stays testable on its own.
 */
export function OverviewPage({ t, openSession, backToConversation, initialData }: OverviewPageProps) {
  const [range, setRange] = useState<OverviewRange>('30d')
  const [cwd, setCwd] = useState('')
  const filters = useMemo(() => (cwd === '' ? undefined : { cwd }), [cwd])
  const { data, loading, error, busy, refresh, retry, workspaceOptions } = useOverviewQuery(range, filters, initialData)

  const progress = data !== null && data.total > 0 ? Math.min(100, Math.round(data.scanned / data.total * 100)) : 0
  const totalSessions = data?.totals.sessions ?? 0
  const hasData = data !== null && totalSessions > 0
  const ready = data !== null && !data.warming && data.scanned >= data.total
  const refreshingInBackground = data !== null && data.warming && data.total > 0 && data.scanned >= data.total
  const firstWarm = data !== null && data.warming && data.totals.sessions === 0
  const errorText = error ?? (data?.lastError !== undefined && data.total === 0 ? data.lastError : null)
  const rangeLabel = (value: OverviewRange): string => t(`overview.range.${value}`)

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
            {workspaceOptions.length > 1 ? (
              <label className="hv-ov-workspace">
                <span className="hv-settings-sr">{t('overview.workspace')}</span>
                <select value={cwd} onChange={event => setCwd(event.target.value)} aria-label={t('overview.workspace')}>
                  <option value="">{t('overview.workspace.all')}</option>
                  {workspaceOptions.map(option => (
                    <option key={option.cwd} value={option.cwd}>{option.label === '' ? t('overview.noWorkspace') : option.label}</option>
                  ))}
                </select>
              </label>
            ) : null}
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
            <strong>{loading ? t('overview.loading') : t('overview.loadingHint')}</strong>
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
                {loading && data.warming ? <div className="hv-ov-kpis" aria-hidden="true">
                  {[0, 1, 2, 3].map(index => <div key={index} className="hv-ov-kpi is-skeleton"><i /><i /><i /></div>)}
                </div> : <OverviewKpis data={data} t={t} />}
                <TrendChart data={data} t={t} />
                <Heatmap data={data} t={t} />
                <ToolsCard data={data} t={t} />
                <FilesCard data={data} t={t} />
                <HiveList data={data} t={t} openSession={openSession} />
                <ProjectsCard data={data} t={t} />
              </div>
            )}

            <footer className="hv-ov-foot">
              <details className="hv-ov-note">
                <summary>{t('overview.note.summary')}</summary>
                <ol>
                  <li>{t('overview.note.honey')}</li>
                  <li>{t('overview.note.rate')}</li>
                  <li>{t('overview.note.hives')}</li>
                  <li>{t('overview.note.heat')}</li>
                </ol>
                <small>{t('overview.note.schema', { version: data.schemaVersion ?? '—' })}</small>
              </details>
              <span>{t('overview.note')}</span>
              {data.generatedAt > 0 ? <span>{t('overview.updated', { time: clockOf(data.generatedAt) })}</span> : null}
            </footer>
          </>
        )}
      </div>
    </section>
  )
}
