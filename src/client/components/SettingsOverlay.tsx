import { Fragment, createElement as h, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, MutableRefObject } from 'react'
import { createPortal } from 'react-dom'
import { soundHub } from '../audio'
import type { Translate } from '../model'
import { EYEBROW } from '../i18n'
import { IconClose, IconGitHub, IconPlus, IconSettings, IconStar } from '../icons'
import { DEFAULT_REPLAY_SPEED, getReplaySpeed, REPLAY_SPEEDS, setReplaySpeed } from '../preferences'
import { currentTheme, HIVE_REPOSITORY_URL, THEME_BUG_URL, THEME_GUIDE_URL, THEME_ISSUES_URL, THEME_PROPOSAL_URL, type HiveThemeMeta } from '../themes'
import { claimStarPrompt, dismissStarPrompt, markStarPromptStarred, snoozeStarPrompt } from '../starPrompt'
import { GardenMark } from './GardenView'
import { StarPrompt } from './StarPrompt'
import { VersionSection } from './VersionSection'
import type { ClientCtxLike } from './HiveView'
import { bundleSizeOf, inspectCapabilities, logCapabilities } from '../capabilities'
import { HIVE_VERSION } from '../version'

function useSoundPrefs() {
  return useSyncExternalStore(soundHub.subscribe, soundHub.getSnapshot, soundHub.getSnapshot)
}

// Registry marks are data so the theme manifest stays importable without React.
function ThemeMark({ mark }: { mark: HiveThemeMeta['mark'] }) {
  return mark === 'garden' ? <GardenMark /> : null
}

interface SettingsOverlayProps {
  t: Translate
  onClose: () => void
  returnFocus?: MutableRefObject<HTMLElement | null>
  client?: ClientCtxLike
}

export function SettingsOverlay({ t, onClose, returnFocus, client }: SettingsOverlayProps) {
  const sound = useSoundPrefs()
  const [speed, setSpeed] = useState<number>(() => getReplaySpeed())
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const dialogRef = useRef<HTMLElement | null>(null)
  const layerRef = useRef<HTMLDivElement | null>(null)
  const starWasOpen = useRef(false)
  const [starOpen, setStarOpen] = useState(false)
  const theme = currentTheme()
  // Diagnostics read the live host seams on every open; a missing service is
  // reported instead of looking like a silent failure.
  const capabilities = inspectCapabilities(client)
  const bundle = bundleSizeOf()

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

  useEffect(() => {
    if (claimStarPrompt()) setStarOpen(true)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      if (starOpen || document.querySelector('.hv-star-layer') !== null) {
        snoozeStarPrompt()
        setStarOpen(false)
      } else {
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, starOpen])

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog === null) return
    if (starOpen) dialog.setAttribute('inert', '')
    else dialog.removeAttribute('inert')
    if (!starOpen && starWasOpen.current) closeRef.current?.focus()
    starWasOpen.current = starOpen
    return () => { dialog.removeAttribute('inert') }
  }, [starOpen])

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
    const inside = active !== null && root.contains(active)
    if (event.shiftKey) {
      if (active === first || !inside) {
        event.preventDefault()
        last.focus()
      }
    } else if (active === last || !inside) {
      event.preventDefault()
      first.focus()
    }
  }

  const changeSpeed = (next: number): void => {
    setSpeed(next)
    setReplaySpeed(next)
  }
  const reset = (): void => {
    soundHub.setEnabled(false)
    soundHub.setVolume(0.6)
    changeSpeed(DEFAULT_REPLAY_SPEED)
  }
  const closeStarPrompt = (): void => {
    snoozeStarPrompt()
    setStarOpen(false)
  }
  const starNow = (): void => {
    markStarPromptStarred()
    setStarOpen(false)
  }
  const neverStar = (): void => {
    dismissStarPrompt()
    setStarOpen(false)
  }

  return (
    <div ref={layerRef} className="hv-settings-layer" role="presentation"
      onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
      <section ref={dialogRef} className="hv-settings" role="dialog" aria-modal={starOpen ? undefined : 'true'} aria-labelledby="hv-settings-title" onKeyDown={trapTab}>
        <button ref={closeRef} type="button" className="hv-icon-btn hv-settings-x" onClick={onClose} aria-label={t('settings.close')} title={t('settings.close')}>
          <IconClose size={18} />
        </button>
        <header className="hv-settings-head">
          <div className="hv-settings-eyebrow">{EYEBROW.settings}</div>
          <h2 id="hv-settings-title" className="hv-settings-title">{t('settings.title')}</h2>
          <p className="hv-settings-lead">{t('settings.lead')}</p>
        </header>

        <VersionSection t={t} client={client} />

        <section className="hv-settings-section hv-theme-section" aria-labelledby="hv-settings-theme-title">
          <div className="hv-theme-head">
            <h3 id="hv-settings-theme-title" className="hv-settings-subtitle">{t('settings.theme')}</h3>
            <p className="hv-theme-lead">{t('settings.theme.lead')}</p>
          </div>
          <div className="hv-theme-grid">
            <div className="hv-theme-card is-current">
              <span className="hv-theme-mark" aria-hidden="true"><ThemeMark mark={theme.mark} /></span>
              <span className="hv-theme-copy">
                <span className="hv-theme-titleline">
                  <span className="hv-theme-name">{t(theme.nameKey)}</span>
                  <span className="hv-theme-badge">{t('settings.theme.current')}</span>
                </span>
                <span className="hv-theme-desc">{t(theme.taglineKey)}</span>
              </span>
            </div>
            <a className="hv-theme-card hv-theme-add" href={THEME_GUIDE_URL} target="_blank" rel="noopener noreferrer">
              <span className="hv-theme-plus" aria-hidden="true"><IconPlus size={18} /></span>
              <span className="hv-theme-copy">
                <span className="hv-theme-name">{t('settings.theme.add')}</span>
                <span className="hv-theme-desc">{t('settings.theme.add.hint')}</span>
              </span>
              <span className="hv-theme-addmark" aria-hidden="true">↗</span>
              <span className="hv-settings-sr">{t('settings.theme.external')}</span>
            </a>
          </div>
          <p className="hv-theme-links">
            <a href={THEME_PROPOSAL_URL} target="_blank" rel="noopener noreferrer">{t('settings.theme.propose')}<span className="hv-settings-sr">{t('settings.theme.external')}</span></a>
            <span aria-hidden="true">·</span>
            <a href={THEME_BUG_URL} target="_blank" rel="noopener noreferrer">{t('settings.theme.report')}<span className="hv-settings-sr">{t('settings.theme.external')}</span></a>
            <span aria-hidden="true">·</span>
            <a href={THEME_ISSUES_URL} target="_blank" rel="noopener noreferrer">{t('settings.theme.issues')}<span className="hv-settings-sr">{t('settings.theme.external')}</span></a>
          </p>
        </section>

        <section className="hv-settings-section" aria-label={t('settings.sound')}>
          <div className="hv-settings-row">
            <div className="hv-settings-rowtext">
              <strong>{t('settings.sound')}</strong>
              <span>{t('settings.sound.hint')}</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={sound.enabled}
              aria-label={t('settings.sound')}
              className={`hv-switch${sound.enabled ? ' is-on' : ''}`}
              onClick={() => soundHub.toggle()}
            ><i /></button>
          </div>
          <div className="hv-settings-row is-slider">
            <label className="hv-settings-rowtext" htmlFor="hv-settings-volume">
              <strong>{t('settings.volume')}</strong>
              <span>{Math.round(sound.volume * 100)}%</span>
            </label>
            <input
              id="hv-settings-volume"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={sound.volume}
              disabled={!sound.enabled}
              aria-label={t('settings.volume')}
              onChange={event => soundHub.setVolume(Number(event.target.value))}
            />
          </div>
          <div className="hv-settings-row is-slider">
            <div className="hv-settings-rowtext">
              <strong>{t('settings.replaySpeed')}</strong>
              <span>{t('settings.replaySpeed.hint')}</span>
            </div>
            <select value={speed} aria-label={t('settings.replaySpeed')} onChange={event => changeSpeed(Number(event.target.value))}>
              {REPLAY_SPEEDS.map(value => <option key={value} value={value}>{value}×</option>)}
            </select>
          </div>
        </section>

        <section className="hv-settings-section hv-github-section" aria-labelledby="hv-settings-github-title">
          <h3 id="hv-settings-github-title" className="hv-settings-subtitle">{t('settings.github')}</h3>
          <div className="hv-github-row">
            <span className="hv-github-mark" aria-hidden="true"><IconGitHub size={22} /></span>
            <span className="hv-github-copy">
              <span className="hv-github-name">{t('settings.github.repo')}</span>
              <a className="hv-github-link" href={HIVE_REPOSITORY_URL} target="_blank" rel="noopener noreferrer">
                {HIVE_REPOSITORY_URL}
                <span className="hv-settings-sr">{t('common.external')}</span>
              </a>
            </span>
            <a className="hv-github-star" href={HIVE_REPOSITORY_URL} target="_blank" rel="noopener noreferrer"
              aria-label={t('settings.github.starAria')} onClick={() => markStarPromptStarred()}>
              <IconStar size={13} /><span>{t('settings.github.star')}</span>
            </a>
          </div>
        </section>

        <details className="hv-settings-section hv-diag" onToggle={event => {
          if (event.currentTarget.open) logCapabilities(client, true)
        }}>
          <summary className="hv-settings-subtitle hv-diag-summary">{t('settings.diagnostics')}</summary>
          <p className="hv-theme-lead">{t('settings.diagnostics.lead')}</p>
          <dl className="hv-diag-list">
            <div className="hv-diag-row">
              <dt>{t('settings.diagnostics.version')}</dt>
              <dd>{HIVE_VERSION}</dd>
            </div>
            <div className="hv-diag-row">
              <dt>{t('settings.diagnostics.bundle')}</dt>
              <dd>{bundle === undefined ? '—' : `${(bundle.bytes / 1024).toFixed(1)} KB`}</dd>
            </div>
            {capabilities.map(capability => (
              <div key={capability.id} className="hv-diag-row">
                <dt>{t(`capability.${capability.id}`)}</dt>
                <dd className={capability.enabled ? 'is-on' : 'is-off'}>{t(capability.enabled ? 'settings.diagnostics.on' : 'settings.diagnostics.off')}</dd>
              </div>
            ))}
          </dl>
        </details>

        <footer className="hv-settings-foot">
          <button type="button" className="hv-btn" onClick={reset}>{t('settings.reset')}</button>
          <span className="hv-settings-note">{t('settings.persistNote')}</span>
          <button type="button" className="hv-btn is-primary" onClick={onClose}>{t('settings.done')}</button>
        </footer>
      </section>
      {starOpen ? (
        <StarPrompt t={t} onStar={starNow} onLater={closeStarPrompt} onNever={neverStar} />
      ) : null}
    </div>
  )
}

export function SettingsButton({ t, client, className }: { t: Translate; client?: ClientCtxLike; className?: string }) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const close = (): void => setOpen(false)
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={className ?? 'hv-pillbtn'}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={t('settings.open')}
        title={t('settings.open')}
      >
        <IconSettings size={15} />
      </button>
      {open ? createPortal(
        h(SettingsOverlay, { t, client, onClose: close, returnFocus: buttonRef }),
        document.body,
      ) : null}
    </>
  )
}
