import { Fragment, createElement as h, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, MutableRefObject } from 'react'
import {
  activeComboOf,
  bestWorkerOf,
  type SwarmSnapshot,
  type Translate,
} from '../model'
import { formatCompact, formatDuration, formatInt } from '../utils'
import { EYEBROW } from '../i18n'
import { reportElapsedOf, reportImageBlob, reportIsLive, reportPlainText } from '../reportImage'
import { IconClose, IconScroll } from '../icons'
import { cacheHitPercentOfTotals, familyMessagesOf } from '../atlas'

interface ReportProps {
  snapshot: SwarmSnapshot
  t: Translate
  onClose: () => void
  returnFocus?: MutableRefObject<HTMLElement | null>
  rich?: { files?: number; reclaimed?: number }
}

function fallbackCopy(text: string): boolean {
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  } catch {
    return false
  }
}

function clockText(): string {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

/**
 * Harvest card. The first line has to answer "how did this turn go" before any
 * table: one conclusion sentence on the left, the honey number on the right,
 * then four main metrics, one line of secondary numbers, the crew and a fold.
 */
export function ReportOverlay({ snapshot, t, onClose, returnFocus, rich }: ReportProps) {
  const [note, setNote] = useState<'copied' | 'requested' | 'failed' | null>(null)
  const [showAllMembers, setShowAllMembers] = useState(false)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const layerRef = useRef<HTMLDivElement | null>(null)
  const dialogRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    closeRef.current?.focus()
    return () => { returnFocus?.current?.focus() }
  }, [returnFocus])
  useEffect(() => {
    const layer = layerRef.current
    if (layer === null) return
    const changed: HTMLElement[] = []
    for (const child of Array.from(document.body.children)) {
      if (!(child instanceof HTMLElement) || child === layer || child.contains(layer)) continue
      if (!child.inert) {
        child.inert = true
        changed.push(child)
      }
    }
    return () => { for (const element of changed) element.inert = false }
  }, [])
  const trapTab = (event: ReactKeyboardEvent<HTMLElement>): void => {
    if (event.key !== 'Tab') return
    const root = dialogRef.current
    if (root === null) return
    const nodes = Array.from(root.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )).filter(node => node.offsetParent !== null)
    if (nodes.length === 0) return
    const first = nodes[0] as HTMLElement
    const last = nodes[nodes.length - 1] as HTMLElement
    const active = document.activeElement
    if (event.shiftKey) {
      if (active === first || !(active !== null && root.contains(active))) {
        event.preventDefault()
        last.focus()
      }
    } else if (active === last) {
      event.preventDefault()
      first.focus()
    }
  }
  const agents = snapshot.peakAgents || snapshot.agents.length
  const totalTasks = snapshot.tasks.length
  const done = snapshot.tasks.filter(task => task.status === 'completed').length
  const outTokens = snapshot.totals.outTokens
  const totalTokens = snapshot.totals.inTokens + outTokens
  const mvp = bestWorkerOf(snapshot.agents)
  const elapsed = reportElapsedOf(snapshot)
  const liveCombo = activeComboOf(snapshot, Date.now())
  const combo = Math.max(snapshot.bestCombo, liveCombo)
  const live = reportIsLive(snapshot)
  const empty = agents === 0 && outTokens === 0 && totalTasks === 0
  const hours = elapsed / 3_600_000
  const rate = hours > 0 ? formatCompact(Math.round(outTokens / hours)) : undefined
  const richCache = cacheHitPercentOfTotals(snapshot.totals)
  const richMessages = rich ? familyMessagesOf(snapshot.agents).length : 0
  const reportTitle = t(live ? 'report.titleLive' : 'report.title')
  const lede = totalTasks > 0
    ? t('report.lede', { agents, time: formatDuration(t, elapsed), done, total: totalTasks })
    : t('report.ledeNoTasks', { agents, time: formatDuration(t, elapsed) })
  const ledeText = live ? `${t('report.live')} · ${lede}` : lede
  const share = mvp !== null && outTokens > 0 ? Math.round(mvp.tokensOut / outTokens * 100) : undefined
  const taskPct = totalTasks > 0 ? Math.max(0, Math.min(100, Math.round(done / totalTasks * 100))) : 0
  const secondary = ([
    { key: 'report.stats.agents', value: agents, text: formatInt(agents) },
    { key: 'report.stats.tokens', value: totalTokens, text: formatCompact(totalTokens) },
    { key: 'report.stats.bestCombo', value: combo, text: formatInt(combo) },
    { key: 'report.stats.compactions', value: snapshot.totals.compactions, text: formatInt(snapshot.totals.compactions) },
  ]).filter(item => item.value > 0)
  const moreRows = ([
    { key: 'report.stats.compactions', value: snapshot.totals.compactions, text: formatInt(snapshot.totals.compactions) },
    { key: 'report.stats.reclaimed', value: rich?.reclaimed, text: rich?.reclaimed === undefined ? '—' : formatCompact(rich.reclaimed) },
    { key: 'report.stats.cache', value: richCache, text: richCache === undefined || !Number.isFinite(richCache) ? '—' : `${Math.round(richCache)}%` },
    { key: 'report.stats.files', value: rich?.files, text: rich?.files === undefined ? '—' : formatInt(rich.files) },
    { key: 'report.stats.messages', value: richMessages, text: formatInt(richMessages) },
  ]).filter(row => row.value !== undefined && Number.isFinite(row.value) && row.value > 0)
  const crew = snapshot.agents.filter(agent => agent.id !== mvp?.id)
  const shownCrew = showAllMembers ? crew : crew.slice(0, 3)
  const hiddenCrew = crew.length - shownCrew.length
  const clearNote = (): void => {
    window.setTimeout(() => setNote(null), 2200)
  }
  const copy = (): void => {
    const text = reportPlainText(snapshot, t)
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined
    if (clipboard !== undefined && typeof clipboard.writeText === 'function') {
      void clipboard.writeText(text).then(() => { setNote('copied'); clearNote() }, () => {
        setNote(fallbackCopy(text) ? 'copied' : 'failed'); clearNote()
      })
    } else {
      setNote(fallbackCopy(text) ? 'copied' : 'failed'); clearNote()
    }
  }
  const save = (): void => {
    void reportImageBlob(snapshot, t).then((blob) => {
      if (blob === null) {
        setNote('failed'); clearNote()
        return
      }
      try {
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = `dsh-hive-link-report-${new Date().toISOString().replace(/[:.]/g, '-')}.png`
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 5000)
        setNote('requested'); clearNote()
      } catch {
        setNote('failed'); clearNote()
      }
    })
  }
  return (
    <div ref={layerRef} className="hv-report-layer" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section ref={dialogRef} className="hv-report" role="dialog" aria-modal="true" aria-label={reportTitle} onKeyDown={trapTab}>
        <button ref={closeRef} type="button" className="hv-icon-btn hv-report-x" onClick={onClose} aria-label={t('report.close')} title={t('report.close')}>
          <IconClose size={18} />
        </button>

        {empty ? (
          <>
            <header className="hv-report-head">
              <div className="hv-report-eyebrow">{EYEBROW.harvest}</div>
            </header>
            <div className="hv-report-empty">
              <strong>{t('report.empty.title')}</strong>
              <p>{t('report.empty.body')}</p>
              <button type="button" className="hv-btn is-primary" onClick={onClose}>{t('report.empty.cta')}</button>
            </div>
          </>
        ) : (
          <>
            <header className="hv-report-head">
              <div className="hv-report-eyebrow">{EYEBROW.harvest}</div>
              <div className="hv-report-hero">
                <div className="hv-report-hero-copy">
                  <h2 className="hv-report-title">{reportTitle}</h2>
                  <p className="hv-report-lede" title={ledeText}>{ledeText}</p>
                </div>
                <div className="hv-report-hero-main">
                  <strong className="hv-report-hero-value">{formatCompact(outTokens)}</strong>
                  <span className="hv-report-hero-unit">
                    {t('report.stats.out')}
                    {rate === undefined ? '' : ` · ${t('report.honeyRate', { value: rate })}`}
                  </span>
                  {live ? <span className="hv-report-hero-unit">{t('report.asOf', { time: clockText() })}</span> : null}
                </div>
              </div>
            </header>

            <div className="hv-report-l1">
              <div>
                <span className="hv-report-l1-label">{t('report.stats.tasks')}</span>
                <strong className="hv-report-l1-value" title={totalTasks === 0 ? t('report.noTasks') : undefined}>
                  {totalTasks === 0 ? '—' : `${done}/${totalTasks}`}
                </strong>
                {totalTasks > 0 ? (
                  <span
                    className="hv-report-l1-bar"
                    style={{ background: `linear-gradient(to right, #c8912b ${taskPct}%, #ece2ca ${taskPct}%)` }}
                  />
                ) : null}
              </div>
              <div>
                <span className="hv-report-l1-label">{t('report.stats.tools')}</span>
                <strong className="hv-report-l1-value">{formatInt(snapshot.totals.toolCalls)}</strong>
              </div>
              <div>
                <span className="hv-report-l1-label">{t('report.stats.writes')}</span>
                <strong className="hv-report-l1-value">{formatInt(snapshot.totals.writeOps)}</strong>
              </div>
              <div>
                <span className="hv-report-l1-label">{t('report.stats.errors')}</span>
                <strong className={`hv-report-l1-value${snapshot.totals.toolErrors > 0 ? ' is-error' : ''}`}>{formatInt(snapshot.totals.toolErrors)}</strong>
              </div>
            </div>

            <p className={`hv-report-l2${secondary.length === 0 ? ' is-empty' : ''}`}>
              {secondary.length === 0
                ? t('report.secondaryEmpty')
                : secondary.map((item, index) => (
                  <Fragment key={item.key}>
                    {index > 0 ? ' · ' : null}
                    <b>{t(item.key)}</b> {item.text}
                  </Fragment>
                ))}
            </p>

            <div className="hv-report-crew">
              {mvp === null ? null : (
                <div className="hv-report-mvp hv-report-card is-mvp">
                  <span className="hv-report-mvp-label">{t('report.mvp')}</span>
                  <span className="hv-report-mvp-name">{mvp.displayName}</span>
                  <span className="hv-report-mvp-line">
                    {t('report.mvpLine', { tokens: formatCompact(mvp.tokensOut), tools: mvp.toolCalls })}
                  </span>
                  {share === undefined ? null : <span className="hv-report-mvp-share">{t('report.mvp.share', { pct: share })}</span>}
                </div>
              )}
              {crew.length === 0 ? null : (
                <ul className="hv-report-crewlist hv-report-card is-roster">
                  {shownCrew.map(agent => (
                    <li key={agent.id} className="hv-report-row">
                      <span className="hv-report-row-dot" aria-hidden="true" />
                      <span className="hv-report-row-name" title={agent.displayName}>{agent.displayName}</span>
                      <span className="hv-report-row-num">{formatCompact(agent.tokensOut)} · {agent.toolCalls}</span>
                    </li>
                  ))}
                </ul>
              )}
              {hiddenCrew > 0 ? (
                <button type="button" className="hv-report-crewmore" onClick={() => setShowAllMembers(true)}>
                  {t('report.membersMore', { n: hiddenCrew })}
                </button>
              ) : null}
            </div>

            <details className="hv-report-more">
              <summary>{t('report.more')}</summary>
              {moreRows.length === 0 ? (
                <p className="hv-report-more-empty">{t('report.moreEmpty')}</p>
              ) : (
                <dl>
                  {moreRows.map(row => (
                    <div key={row.key}><dt>{t(row.key)}</dt><dd>{row.text}</dd></div>
                  ))}
                </dl>
              )}
            </details>

            <p className="hv-report-note">{t('report.observedNote')}</p>
          </>
        )}

        <footer className="hv-report-foot">
          <span className="hv-report-brand">{t('report.footer')}</span>
          <div className="hv-report-actions">
            {note !== null ? <span className={`hv-report-note-toast is-${note}`}>{t(note === 'copied' ? 'report.copied' : note === 'requested' ? 'report.saveRequested' : 'report.failed')}</span> : null}
            {empty ? null : (
              <>
                <button type="button" className="hv-btn" onClick={copy}>
                  <IconScroll size={15} />
                  {t('report.copy')}
                </button>
                <button type="button" className="hv-btn is-primary" onClick={save}>
                  {t('report.save')}
                </button>
              </>
            )}
            <button type="button" className="hv-btn is-ghost" onClick={onClose}>{t('report.close')}</button>
          </div>
        </footer>
      </section>
    </div>
  )
}
