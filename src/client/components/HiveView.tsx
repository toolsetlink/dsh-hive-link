import {
  Fragment,
  createElement as h,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import type { CSSProperties } from 'react'
import type { AmberGarden } from './AtlasView'
import { createPortal } from 'react-dom'
import { soundHub } from '../audio'
import type { useReplay } from './Replay'
import { UpdateNotice } from './UpdateNotice'
import { IconCollapse, IconExpand, IconScroll, IconSound, IconSoundOff } from '../icons'
import { jarStateOf, levelOf, type Translate } from '../model'
import { hiveTheme } from '../config'
import { formatDuration } from '../utils'
import { GardenIcon, GardenMark, GardenView } from './GardenView'
import { ReportOverlay } from './ReportOverlay'
import { SettingsButton } from './SettingsButton'
import { GardenHelp } from './GardenHelp'
import { GardenGuide } from './GuideLayer'
import { Badges } from './hive/Badges'
import { HudCards } from './hive/HudCards'
import { TaskBoard } from './hive/TaskBoard'
import { TickerFeed } from './hive/TickerFeed'
import { useAlerts } from './hive/useAlerts'
import { useImmersion } from './hive/useImmersion'
import { useNow, useSoundPrefs, type ClientCtxLike } from './hive/hooks'
import { clockOf, gardenNote, statusOf } from './hive/status'

export type { ClientCtxLike } from './hive/hooks'
export { useSwarm } from './hive/hooks'
export { WorkerInspector } from './hive/WorkerInspector'
export { clockOf, statusOf } from './hive/status'

export interface HiveViewProps {
  client: ClientCtxLike
  sessionId?: string
}

interface GardenProps {
  client: ClientCtxLike
  sessionId: string
  t: Translate
  amber: AmberGarden
}

export function FullGarden({ client, sessionId, t, replay, sidebar, amber }: GardenProps & {
  replay: Pick<ReturnType<typeof useReplay>, 'snapshot' | 'clock' | 'exit'>
  sidebar: boolean
}) {
  const { snapshot, clock } = replay
  const sound = useSoundPrefs()
  const wallTime = useNow(500)
  const now = clock ? snapshot.lastAt ?? 0 : wallTime
  const replaying = !!clock
  useEffect(() => {
    if (replaying) return soundHub.silence()
  }, [replaying])
  const { selectedId, pick: setSelectedId } = amber
  const [reportOpen, setReportOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [guideRun, setGuideRun] = useState(0)
  const reportButton = useRef<HTMLButtonElement | null>(null)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const { immersed, toggle: toggleImmersion, expandButton } = useImmersion({ rootRef, sessionId, replaying, reportOpen })
  const status = statusOf(snapshot, t, now)
  const selectedAgent = selectedId === null ? undefined : snapshot.agents.find(agent => agent.id === selectedId)
  const elapsed = snapshot.firstAt === undefined ? 0 : Math.max(0, (status.anyRunning ? now : snapshot.lastAt ?? snapshot.firstAt) - snapshot.firstAt)
  const level = levelOf(Math.max(1, snapshot.peakAgents || snapshot.agents.length))
  const jar = jarStateOf(snapshot.totals.outTokens)
  const activeCombo = status.combo
  const moodClass = status.anyRunning ? (status.frenzy ? 'frenzy' : 'working') : snapshot.phase === 'victory' ? 'victory' : 'idle'
  const immersiveStyle: CSSProperties | undefined = immersed
    ? {
        position: 'fixed', inset: 0, width: '100vw', height: '100vh', maxHeight: 'none', minHeight: 0,
        margin: 0, zIndex: 2147482000, borderRadius: 0, overflow: 'hidden',
      }
    : undefined
  const historyLoading = amber.historyLoading === true
  const replayBlocked = !snapshot.agents.length || amber.loading
  const replayHint = replayBlocked
    ? amber.historyFailed === true ? t('state.historyError')
      : historyLoading ? t('state.loadingHistory')
        : snapshot.agents.length ? t('replay.empty') : t('state.emptyGarden')
    : null
  const hasHistory = !clock && !!snapshot.lastAt && !status.anyRunning
  const latest = snapshot.broadcasts.at(-1)
  const alerts = useAlerts(snapshot, t, now)

  useEffect(() => {
    if (selectedId !== null && selectedAgent === undefined) setSelectedId(null)
  }, [selectedId, selectedAgent])

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const root = rootRef.current
      if (event.key !== 'Escape' || !root) return
      if (!reportOpen && (root.closest('[inert]') || !immersed && !root.contains(document.activeElement))) return
      if (reportOpen) {
        if (!document.querySelector('.hv-help-layer')) closeReport()
        return
      }
      if (selectedId !== null) {
        setSelectedId(null)
        return
      }
      if (immersed) {
        toggleImmersion()
        return
      }
      if (clock) replay.exit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [reportOpen, immersed, selectedId, clock, setSelectedId])

  const pick = useCallback((id: string | null) => {
    setSelectedId(id)
    if (id) rootRef.current?.querySelector('.hv-stage-wrap')?.scrollIntoView({ block: 'nearest' })
  }, [setSelectedId])
  const closeReport = useCallback(() => {
    setReportOpen(false)
    window.setTimeout(() => reportButton.current?.focus(), 0)
  }, [])

  const startReplay = amber.start
  const replayInvite = (): void => {
    pick(null)
    rootRef.current?.scrollTo({ top: 0 })
    void startReplay()
  }
  // Sidebar mode: hand the user over to the session view instead of rebuilding
  // the full garden inside a 360px pane (that layout lands in 0.8.0).
  const [openHint, setOpenHint] = useState(false)
  const openInSession = (): void => {
    try {
      const workspace = client.get('uiWorkspace') as { openSession?: (id: string) => void } | undefined
      if (typeof workspace?.openSession === 'function' && sessionId !== '') {
        workspace.openSession(sessionId)
        return
      }
    } catch {
      // Fall through to the explanation.
    }
    setOpenHint(true)
  }

  const body = (
    <div
      ref={rootRef}
      className={`hv-root hv-full${sidebar && !immersed ? ' hv-sidebar' : ''} hv-mood-${moodClass}${clock ? ' is-replaying' : ''}${immersed ? ' hv-immersed' : ''}`}
      style={immersiveStyle}
      tabIndex={immersed ? -1 : undefined}
    >
      <header className="hv-top">
        <div className="hv-heading">
          <GardenMark />
          <h1 className="hv-title">{t('app.commandCenter')}</h1>
          <div className="hv-mission">
            <span className="hv-mission-name">{snapshot.title || t('common.defaultTitle')}</span>
            <span className="hv-mission-time">{formatDuration(t, elapsed)}</span>
          </div>
        </div>
        <div className="hv-top-right">
          <span className={`hv-phase is-${status.tone}`} role="status" aria-live="polite">
            {clock ? t('replay.title') : status.label}
          </span>
          {!clock && (
            <button type="button" className="hv-pillbtn is-replay" data-guide-anchor="guide.replay" title={replayHint ?? t('replay.title')} aria-label={t('replay.start')}
              aria-describedby={replayHint !== null ? 'hv-replay-reason' : undefined}
              disabled={replayBlocked} onClick={() => { pick(null); void startReplay() }}>
              <GardenIcon name="replay" /><span>{t('replay.start')}</span>
            </button>
          )}
          {!clock && <button
            type="button"
            className={`hv-pillbtn${sound.enabled ? ' is-on' : ''}`}
            onClick={() => soundHub.toggle()}
            aria-pressed={sound.enabled}
            aria-label={t('hud.soundAria')}
            title={t('hud.soundAria')}
          >
            {sound.enabled ? <IconSound size={15} /> : <IconSoundOff size={15} />}
          </button>}
          {!clock && <SettingsButton t={t} client={client} />}
          {!clock && <button ref={reportButton} type="button" className="hv-pillbtn is-report" data-guide-anchor="guide.report" onClick={() => setReportOpen(true)} aria-label={t('hud.viewReport')} title={t('hud.viewReport')}>
            <IconScroll size={15} />
            <span>{t('hud.viewReport')}</span>
          </button>}
          <GardenHelp
            t={t}
            client={client}
            replaying={!!clock}
            onOpenChange={setHelpOpen}
            onShowGuide={() => {
              setReportOpen(false)
              setGuideRun(run => run + 1)
            }}
          />
          <button
            type="button"
            className="hv-pillbtn"
            ref={expandButton}
            onClick={toggleImmersion}
            aria-pressed={immersed}
            aria-label={immersed ? t('hud.exitFullscreen') : t('hud.fullscreen')}
            title={immersed ? t('hud.exitFullscreen') : t('hud.fullscreen')}
          >
            {immersed ? <IconCollapse size={15} /> : <IconExpand size={15} />}
          </button>
        </div>
      </header>
      <UpdateNotice client={client} t={t} />
      {alerts.length > 0 ? (
        <div className="hv-alerts" role="status" aria-live="polite">
          {alerts.map(item => (
            <span key={item.key} className={`hv-alert is-${item.tone}`}><i aria-hidden="true" />{item.text}</span>
          ))}
        </div>
      ) : null}

      <main className="hv-main">
        <div className="hv-stage-wrap">
        <section className={`hv-stage${status.frenzy ? ' is-frenzy' : ''}`} aria-label={t('app.commandCenter')}>
          <GardenView amber={amber.scene} snapshot={snapshot} clock={clock} compact={sidebar && !immersed} selectedId={selectedId} onPick={pick} t={t} />
          {activeCombo > 0 && status.anyRunning ? <div className="hv-combo is-live" title={t('hud.comboHint')}>
            <span className="hv-combo-label">{t('hud.label.combo')}</span>
            <strong className="hv-combo-value">×{activeCombo}</strong>
            {status.frenzy ? <span className="hv-combo-tag">{t('hud.status.frenzy')}</span> : null}
          </div> : jar.jars > 0 ? <div className="hv-combo hv-harvest">
            <GardenIcon name="honey" /><span>{t('hud.label.jar')}</span><strong>×{jar.jars}</strong>
          </div> : null}
          <div className="hv-stage-chips">
            <span className="hv-garden-name">{t(hiveTheme().nameKey)}</span>
            <span className="hv-badge is-level">Lv.{level.level} · {t(level.key)}</span>
            <Badges snapshot={snapshot} t={t} now={now} />
          </div>
          {amber.controls}
        </section>
        {amber.inspector}
        </div>

        {!clock && replayHint !== null ? <p className="hv-stage-note" id="hv-replay-reason" role="status">{replayHint}</p> : null}
        {amber.timeline}
        <div className={`hv-latest is-${latest?.tone ?? 'idle'}`}>
          <span className="hv-latest-label"><i className="hv-feed-dot" aria-hidden="true" />{t('hud.ticker')}</span>
          <p className="hv-latest-text">{latest?.text ?? gardenNote(snapshot, t)}</p>
          {latest !== undefined ? <time className="hv-latest-time">{clockOf(latest.time)}</time> : null}
        </div>

        <HudCards snapshot={snapshot} t={t} now={now} clock={!!clock} />

        <div className="hv-lower">
          <TaskBoard snapshot={snapshot} t={t} now={now} sessionId={sessionId} selectedId={selectedId} pick={pick} />
          <TickerFeed snapshot={snapshot} t={t} hasHistory={hasHistory} anyRunning={status.anyRunning} loading={amber.loading} onStartReplay={replayInvite} />
        </div>
      </main>
      <footer className="hv-foot">
        <span><i className="hv-foot-dot" />{t(clock ? 'replay.footer' : 'hud.footer')}</span>
        {sidebar && !clock ? (
          <button type="button" className="hv-open-session" onClick={openInSession}>
            {t('sidebar.openInSession')}
          </button>
        ) : null}
        {openHint ? <span className="hv-open-hint" role="status">{t('sidebar.openInSession.hint')}</span> : null}
        <span className="hv-foot-right">{snapshot.bestCombo > 0 && <>{t('hud.label.best')} ×{snapshot.bestCombo} · </>}{t('hud.label.jar')} ×{jar.jars}</span>
      </footer>
      <GardenGuide
        t={t}
        sessionId={sessionId}
        hasContent={snapshot.agents.length > 0 && !amber.loading}
        replaying={!!clock}
        immersed={immersed}
        blocked={reportOpen || helpOpen}
        run={guideRun}
      />
    </div>
  )

  const report = reportOpen ? createPortal(
    <ReportOverlay snapshot={snapshot} rich={amber.report} t={t} onClose={closeReport} returnFocus={reportButton} />,
    document.body,
  ) : null

  if (immersed) {
    return createPortal(<Fragment>{body}{report}</Fragment>, document.body)
  }
  return <Fragment>{body}{report}</Fragment>
}
