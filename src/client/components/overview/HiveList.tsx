import { createElement as h, useState } from 'react'
import type { HiveOverviewHive, HiveOverviewResult } from '../../../shared/overview'
import type { Translate } from '../../model'
import { formatCompact } from '../../utils'
import { plural } from '../../i18n'
import { basenameOf } from '../../../shared/value'
import { CardHead, TopCaption, TopMore } from './glyphs'

function pad2(value: number): string {
  return String(value).padStart(2, '0')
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

function hiveTitle(hive: HiveOverviewHive, t: Translate): string {
  return hive.title.trim() === '' ? t('overview.untitled') : hive.title
}

/**
 * Recent hives. The role filter only narrows this list: the KPIs, the trend and
 * the heatmap keep the colony totals, which the card subheading states.
 */
export function HiveList({ data, t, openSession }: {
  data: HiveOverviewResult
  t: Translate
  openSession?: (sessionId: string) => void
}) {
  const [includeWorkers, setIncludeWorkers] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const queens = data.hives
  const workers = data.workerHives ?? []
  const hasWorkers = workers.length > 0
  const list = includeWorkers
    ? [...queens, ...workers].sort((a, b) => b.updatedAt - a.updatedAt || b.outTokens - a.outTokens)
    : queens
  const defaultShown = data.topN?.hives.shown ?? list.length
  const shown = expanded ? list.length : Math.min(defaultShown, list.length)
  const total = hasWorkers && includeWorkers ? list.length : data.topN?.hives.total
  const canExpand = list.length > shown
  const visible = list.slice(0, shown)
  return (
    <article className="hv-ov-card hv-ov-hives-card">
      <CardHead title={t('overview.hives')} sub={includeWorkers ? t('overview.hives.subFiltered') : t('overview.hives.sub')}>
        {hasWorkers ? (
          <div className="hv-ov-seg" role="group" aria-label={t('overview.hives.filter')}>
            <button type="button" aria-pressed={!includeWorkers} onClick={() => setIncludeWorkers(false)}>
              {t('overview.hives.filter.all')}
            </button>
            <button type="button" aria-pressed={includeWorkers} onClick={() => setIncludeWorkers(true)}>
              {t('overview.hives.filter.workers')}
            </button>
          </div>
        ) : null}
        <TopCaption shown={shown} total={total} t={t} />
      </CardHead>
      {list.length === 0 ? <p className="hv-ov-cardempty">{t('overview.hives.empty')}</p> : (
        <ol className="hv-ov-hives">
          {visible.map((hive, index) => (
            <li key={hive.id} className={hive.isWorker ? 'is-worker' : undefined}>
              <button type="button" className="hv-ov-hive" onClick={() => openSession?.(hive.id)} disabled={openSession === undefined}
                title={hive.cwd === undefined ? undefined : hive.cwd}>
                <span className="hv-ov-hive-rank" aria-hidden="true">{pad2(index + 1)}</span>
                <span className="hv-ov-hive-main">
                  <span className="hv-ov-hive-titleline">
                    {hive.isWorker ? <span className="hv-ov-hive-branch" aria-hidden="true">↳</span> : null}
                    <strong>{hiveTitle(hive, t)}</strong>
                    <em className={`hv-ov-chip${hive.isWorker ? ' is-worker' : ''}`}>{hive.isWorker ? t('overview.worker') : t('overview.queen')}</em>
                  </span>
                  <span className="hv-ov-hive-meta">
                    {t('overview.hive.meta', {
                      project: hive.cwd === undefined ? t('overview.noWorkspace') : basenameOf(hive.cwd),
                      time: whenOf(hive.updatedAt, Date.now()),
                      turns: hive.turns,
                    })}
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
      <TopMore expanded={expanded} shown={shown} loaded={list.length} total={total} t={t}
        onToggle={() => setExpanded(value => !value)} visible={canExpand} />
    </article>
  )
}
