import { createElement as h, type Ref } from 'react'
import type { SwarmSnapshot, Translate } from '../model'
import { formatDuration } from '../utils'
import { soundHub } from '../audio'
import { IconCollapse, IconExpand, IconScroll, IconSound, IconSoundOff } from '../icons'
import { GardenIcon, GardenMark } from './GardenView'
import { GardenHelp } from './GardenHelp'
import { SettingsButton } from './SettingsButton'
import type { ClientCtxLike } from './hive/hooks'
import type { statusOf } from './hive/status'

interface GardenHeaderProps {
  client: ClientCtxLike
  t: Translate
  snapshot: SwarmSnapshot
  status: ReturnType<typeof statusOf>
  clock: unknown
  elapsed: number
  replayHint: string | null
  replayBlocked: boolean
  sound: { enabled: boolean }
  onReplay: () => void
  onClearSelection: () => void
  onOpenReport: () => void
  reportButton: Ref<HTMLButtonElement>
  onHelpOpenChange: (open: boolean) => void
  onShowGuide: () => void
  expandButton: Ref<HTMLButtonElement>
  immersed: boolean
  onToggleImmersion: () => void
}

/** Top bar of the garden: mission, phase, replay, sound, settings, report, help and immersion. */
export function GardenHeader({
  client, t, snapshot, status, clock, elapsed, replayHint, replayBlocked, sound,
  onReplay, onClearSelection, onOpenReport, reportButton, onHelpOpenChange, onShowGuide,
  expandButton, immersed, onToggleImmersion,
}: GardenHeaderProps) {
  return (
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
            disabled={replayBlocked} onClick={() => { onClearSelection(); void onReplay() }}>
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
        {!clock && <button ref={reportButton} type="button" className="hv-pillbtn is-report" data-guide-anchor="guide.report" onClick={onOpenReport} aria-label={t('hud.viewReport')} title={t('hud.viewReport')}>
          <IconScroll size={15} />
          <span>{t('hud.viewReport')}</span>
        </button>}
        <GardenHelp
          t={t}
          client={client}
          replaying={!!clock}
          onOpenChange={onHelpOpenChange}
          onShowGuide={onShowGuide}
        />
        <button
          type="button"
          className="hv-pillbtn"
          ref={expandButton}
          onClick={onToggleImmersion}
          aria-pressed={immersed}
          aria-label={immersed ? t('hud.exitFullscreen') : t('hud.fullscreen')}
          title={immersed ? t('hud.exitFullscreen') : t('hud.fullscreen')}
        >
          {immersed ? <IconCollapse size={15} /> : <IconExpand size={15} />}
        </button>
      </div>
    </header>
  )
}
