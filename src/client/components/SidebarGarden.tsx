import { createElement as h, useState, type ReactNode } from 'react'
import type { SwarmSnapshot } from '../model'
import { levelOf, jarStateOf, type Translate } from '../model'
import { formatDuration } from '../utils'
import { clockOf, gardenNote, statusOf } from './hive/status'
import { TaskBoard } from './hive/TaskBoard'
import { TickerFeed } from './hive/TickerFeed'
import { GardenIcon } from './GardenView'
import { isSidebarCollapsed, toggleSidebarBlock, type SidebarBlock } from '../sidebar'
import type { AmberGarden } from './AtlasView'

function Section({ id, title, t, children }: {
  id: SidebarBlock
  title: string
  t: Translate
  children: ReactNode
}) {
  const [open, setOpen] = useState(() => !isSidebarCollapsed(id))
  const toggle = (): void => setOpen(toggleSidebarBlock(id))
  return (
    <section className={`hv-sb-block${open ? ' is-open' : ''}`}>
      <h3 className="hv-sb-head">
        <button type="button" aria-expanded={open} aria-controls={`hv-sb-${id}`} onClick={toggle}>
          <span>{title}</span>
          <i aria-hidden="true">{open ? '−' : '+'}</i>
          <em className="hv-sb-sr">{open ? t('sidebar.collapse') : t('sidebar.expand')}</em>
        </button>
      </h3>
      {open ? <div className="hv-sb-body" id={`hv-sb-${id}`}>{children}</div> : null}
    </section>
  )
}

interface SidebarGardenProps {
  snapshot: SwarmSnapshot
  clock: unknown
  now: number
  t: Translate
  amber: AmberGarden
  stage: ReactNode
  timeline: ReactNode
  hasHistory: boolean
  onStartReplay: () => void
  onOpenReport: () => void
  onOpenSession: () => void
  reportButton: (node: HTMLButtonElement | null) => void
  selectedId: string | null
  pick: (id: string | null) => void
  sessionId: string
}

/**
 * ≤360px sidebar: the first screen keeps the stage, the status summary, the
 * latest event and the member entry; the four heavy blocks start collapsed and
 * remember their state per browser. The sticky CTA hands the user to the main
 * garden without losing the current session.
 */
export function SidebarGarden({
  snapshot, clock, now, t, amber, stage, timeline, hasHistory,
  onStartReplay, onOpenReport, onOpenSession, reportButton, selectedId, pick, sessionId,
}: SidebarGardenProps) {
  const status = statusOf(snapshot, t, now)
  const elapsed = snapshot.firstAt === undefined ? 0 : Math.max(0, (status.anyRunning ? now : snapshot.lastAt ?? snapshot.firstAt) - snapshot.firstAt)
  const level = levelOf(Math.max(1, snapshot.peakAgents || snapshot.agents.length))
  const jar = jarStateOf(snapshot.totals.outTokens)
  const latest = snapshot.broadcasts.at(-1)
  const members = snapshot.agents.slice(0, 4)
  const lead = snapshot.agents.find(agent => agent.id === sessionId) ?? snapshot.agents[0]
  return (
    <main className="hv-main hv-main-sidebar">
      {stage}
      {timeline}
      <div className={`hv-sb-status is-${status.tone}`} role="status" aria-live="polite">
        <span className="hv-phase">{clock ? t('replay.title') : status.label}</span>
        <span>{formatDuration(t, elapsed)}</span>
        <span className="hv-sb-level">Lv.{level.level} · {t(level.key)}</span>
        <span>{t('hud.label.jar')} ×{jar.jars}</span>
      </div>
      <div className={`hv-latest is-${latest?.tone ?? 'idle'}`}>
        <span className="hv-latest-label"><i className="hv-feed-dot" aria-hidden="true" />{t('hud.ticker')}</span>
        <p className="hv-latest-text">{latest?.text ?? gardenNote(snapshot, t)}</p>
        {latest !== undefined ? <time className="hv-latest-time">{clockOf(latest.time)}</time> : null}
      </div>
      <div className="hv-sb-members" role="group" aria-label={t('theme.members')}>
        {members.map(agent => (
          <button key={agent.id} type="button"
            className={`${agent.running ? 'is-working' : ''}${agent.failed ? ' is-failed' : ''}`}
            aria-pressed={agent.id === selectedId}
            aria-label={t('hud.inspector.openAgent', { name: agent.displayName })}
            onClick={() => pick(agent.id)}>
            <b>{agent.displayName}</b>
          </button>
        ))}
        {lead !== undefined && snapshot.agents.length > members.length ? (
          <button type="button" className="hv-sb-more" onClick={() => pick(lead.id)}>
            +{snapshot.agents.length - members.length}
          </button>
        ) : null}
      </div>
      <Section id="comb" title={t('atlas.comb.title')} t={t}>
        <p className="hv-sb-note">{t('sidebar.comb.lead')}</p>
        <button type="button" className="hv-sb-link" onClick={() => amber.scene.open('hive')}>
          <GardenIcon name="honey" />{t('sidebar.comb.open')}
        </button>
      </Section>
      <Section id="tasks" title={t('theme.tasks')} t={t}>
        <TaskBoard snapshot={snapshot} t={t} now={now} sessionId={sessionId} selectedId={selectedId} pick={pick} />
      </Section>
      <Section id="report" title={t('glossary.harvest')} t={t}>
        <p className="hv-sb-note">{t('sidebar.report.lead')}</p>
        <button type="button" className="hv-sb-link" ref={reportButton} onClick={onOpenReport}>
          <GardenIcon name="writes" />{t('sidebar.report.open')}
        </button>
      </Section>
      <Section id="feed" title={t('theme.feed')} t={t}>
        <TickerFeed snapshot={snapshot} t={t} hasHistory={hasHistory} anyRunning={status.anyRunning}
          loading={amber.loading} onStartReplay={onStartReplay} />
      </Section>
      <div className="hv-sb-foot">
        <button type="button" className="hv-sb-cta" onClick={onOpenSession}>{t('sidebar.openInGarden')}</button>
      </div>
    </main>
  )
}
