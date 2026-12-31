import { Fragment, createElement as h, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import type { Translate } from '../model'
import { IconArrow, IconClose, IconGlossary, IconHelp, IconInfo, IconGitHub, IconRefresh, IconStar } from '../icons'
import { HIVE_LICENSE_URL, HIVE_REPOSITORY_URL } from '../themes'
import { GardenMark } from './GardenView'
import { getSceneLabels, setSceneLabels, subscribeSceneLabels, type SceneLabels } from '../guide'
import { StarInvite } from './StarPrompt'
import { VersionSection } from './VersionSection'

type HelpView = 'menu' | 'glossary' | 'about'

/** Metaphor → function pairs, shared with the README glossary. */
const GLOSSARY: readonly [string, string][] = [
  ['glossary.bee', 'glossary.bee.meaning'],
  ['glossary.queen', 'glossary.queen.meaning'],
  ['glossary.flower', 'glossary.flower.meaning'],
  ['glossary.hive', 'glossary.hive.meaning'],
  ['glossary.comb', 'glossary.comb.meaning'],
  ['glossary.seal', 'glossary.seal.meaning'],
  ['glossary.prune', 'glossary.prune.meaning'],
  ['glossary.harvest', 'glossary.harvest.meaning'],
  ['glossary.post', 'glossary.post.meaning'],
]

interface GardenHelpProps {
  t: Translate
  client?: { get(name: string): unknown }
  /** The guide cannot start while a replay is running. */
  replaying?: boolean
  onShowGuide?: () => void
  onOpenChange?: (open: boolean) => void
}

function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(
    'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
  )).filter(node => node.offsetParent !== null)
}

const LABEL_CHOICES: readonly SceneLabels[] = ['auto', 'on', 'off']

export function HelpMenu({ t, replaying, labels = 'auto', onLabels, onGuide, onGlossary, onAbout }: {
  t: Translate
  replaying: boolean
  labels?: SceneLabels
  onLabels?: (next: SceneLabels) => void
  onGuide: () => void
  onGlossary: () => void
  onAbout: () => void
}) {
  return (
    <div className="hv-help-menu" role="menu" aria-label={t('help.open')}>
      <button type="button" role="menuitem" className="hv-help-item" disabled={replaying}
        title={replaying ? t('help.guide.replayBlocked') : undefined} onClick={onGuide}>
        <IconRefresh size={15} />
        <span>{t('help.guide')}</span>
        {replaying ? <em className="hv-help-note">{t('help.guide.replayBlocked')}</em> : null}
      </button>
      <button type="button" role="menuitem" className="hv-help-item" onClick={onGlossary}>
        <IconGlossary size={15} />
        <span>{t('help.glossary')}</span>
      </button>
      <div className="hv-help-labels" role="group" aria-label={t('scene.labels')}>
        <span>{t('scene.labels')}</span>
        <span className="hv-help-labelset">
          {LABEL_CHOICES.map(value => (
            <button key={value} type="button" aria-pressed={labels === value}
              className={`hv-help-label${labels === value ? ' is-on' : ''}`}
              onClick={() => onLabels?.(value)}>
              {t(`scene.labels.${value}`)}
            </button>
          ))}
        </span>
      </div>
      <span className="hv-help-sep" aria-hidden="true" />
      <button type="button" role="menuitem" className="hv-help-item" onClick={onAbout}>
        <IconInfo size={15} />
        <span>{t('help.about')}</span>
      </button>
    </div>
  )
}

/** Metaphor ↔ function table; also the source of the README glossary. */
export function GardenGlossary({ t, onBack }: { t: Translate; onBack: () => void }) {
  return (
    <div className="hv-help-panel" role="group" aria-label={t('help.glossary')}>
      <h2 className="hv-help-title">{t('help.glossary')}</h2>
      <p className="hv-help-lead">{t('help.glossary.lead')}</p>
      <dl className="hv-help-glossary">
        {GLOSSARY.map(([term, meaning]) => (
          <div key={term} className="hv-help-glossary-row">
            <dt>{t(term)}</dt>
            <dd>{t(meaning)}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="hv-help-back" onClick={onBack}>
        <IconArrow size={13} /><span>{t('help.back')}</span>
      </button>
    </div>
  )
}

/** About: version, licence, repository, data note, static Star and the invite. */
export function AboutPanel({ t, client, onBack }: {
  t: Translate
  client?: { get(name: string): unknown }
  onBack: () => void
}) {
  return (
    <div className="hv-help-panel hv-about" role="group" aria-labelledby="hv-about-title">
      <header className="hv-about-head">
        <span className="hv-about-mark" aria-hidden="true"><GardenMark size={30} /></span>
        <div>
          <h2 id="hv-about-title" className="hv-help-title">{t('about.title')}</h2>
          <p className="hv-help-lead">{t('about.lead')}</p>
        </div>
      </header>
      <VersionSection t={t} client={client} />
      <dl className="hv-about-rows">
        <div className="hv-about-row">
          <dt>{t('about.license')}</dt>
          <dd>
            <a href={HIVE_LICENSE_URL} target="_blank" rel="noopener noreferrer">
              Apache-2.0<span className="hv-help-external">{t('about.external')}</span>
            </a>
          </dd>
        </div>
        <div className="hv-about-row">
          <dt>{t('about.repo')}</dt>
          <dd>
            <a href={HIVE_REPOSITORY_URL} target="_blank" rel="noopener noreferrer">
              {HIVE_REPOSITORY_URL.replace(/^https:\/\//, '')}
              <span className="hv-help-external">{t('about.external')}</span>
            </a>
          </dd>
        </div>
        <div className="hv-about-row">
          <dt>{t('about.data')}</dt>
          <dd>{t('about.data.value')}</dd>
        </div>
      </dl>
      <a className="hv-about-star" href={HIVE_REPOSITORY_URL} target="_blank" rel="noopener noreferrer"
        aria-label={t('about.starAria')}>
        <IconStar size={13} /><span>{t('about.star')}</span>
        <span className="hv-help-external">{t('about.external')}</span>
      </a>
      <StarInvite t={t} surface="about" />
      <button type="button" className="hv-help-back" onClick={onBack}>
        <IconArrow size={13} /><span>{t('help.back')}</span>
      </button>
    </div>
  )
}

/**
 * Garden help: a `?` button in the top bar that opens a small non-modal
 * popover holding the guide replay, the garden glossary and About. Action
 * entries deliberately live here rather than in the DSH config schema.
 */
export function GardenHelp({ t, client, replaying = false, onShowGuide, onOpenChange }: GardenHelpProps) {
  const [view, setView] = useState<HelpView | null>(null)
  const button = useRef<HTMLButtonElement | null>(null)
  const layer = useRef<HTMLDivElement | null>(null)
  const [pos, setPos] = useState<{ top: number; right: number; width: number } | null>(null)

  const open = useCallback((): void => {
    const rect = button.current?.getBoundingClientRect()
    if (rect !== undefined) {
      setPos({
        top: Math.round(rect.bottom + 8),
        right: Math.max(12, Math.round(window.innerWidth - rect.right)),
        width: Math.min(320, window.innerWidth - 24),
      })
    }
    setView('menu')
    onOpenChange?.(true)
  }, [onOpenChange])

  const close = useCallback((refocus = true): void => {
    setView(null)
    onOpenChange?.(false)
    if (refocus) window.setTimeout(() => button.current?.focus(), 0)
  }, [onOpenChange])

  useEffect(() => {
    if (view === null) return
    const root = layer.current
    if (root !== null) focusables(root)[0]?.focus()
  }, [view])

  useEffect(() => {
    if (view === null) return
    const onPointer = (event: PointerEvent): void => {
      const target = event.target as Node | null
      if (target === null) return
      if (layer.current?.contains(target) || button.current?.contains(target)) return
      close()
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
      }
    }
    document.addEventListener('pointerdown', onPointer, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [view, close])

  const onMenuKey = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (view !== 'menu') return
    const items = layer.current === null ? [] : Array.from(layer.current.querySelectorAll<HTMLElement>('[role="menuitem"]'))
    if (items.length === 0) return
    const index = items.findIndex(item => item === document.activeElement)
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      const next = (index + step + items.length) % items.length
      items[next]?.focus()
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      items[event.key === 'Home' ? 0 : items.length - 1]?.focus()
    }
  }

  const startGuide = (): void => {
    close(false)
    onShowGuide?.()
  }

  const labels = useSyncExternalStore(subscribeSceneLabels, getSceneLabels, getSceneLabels)
  const menu = (
    <HelpMenu
      t={t}
      replaying={replaying}
      labels={labels}
      onLabels={setSceneLabels}
      onGuide={startGuide}
      onGlossary={() => setView('glossary')}
      onAbout={() => setView('about')}
    />
  )

  const glossary = <GardenGlossary t={t} onBack={() => setView('menu')} />

  const about = <AboutPanel t={t} client={client} onBack={() => setView('menu')} />

  return (
    <>
      <button
        ref={button}
        type="button"
        className="hv-pillbtn is-help"
        data-guide-anchor="guide.help"
        aria-haspopup="menu"
        aria-expanded={view !== null}
        aria-label={t('help.open')}
        title={t('help.open')}
        onClick={() => { if (view === null) open(); else close() }}
      >
        <IconHelp size={15} />
        <span>{t('help.open')}</span>
      </button>
      {view === null ? null : createPortal(
        <div
          ref={layer}
          className="hv-help-layer"
          style={pos === null ? undefined : { top: pos.top, right: pos.right, width: pos.width }}
          onKeyDown={onMenuKey}
        >
          <button type="button" className="hv-icon-btn hv-help-x" onClick={() => close()} aria-label={t('help.close')} title={t('help.close')}>
            <IconClose size={16} />
          </button>
          {view === 'menu' ? menu : view === 'glossary' ? glossary : about}
        </div>,
        document.body,
      )}
    </>
  )
}

/** Static GitHub line reused by About and the settings card. */
export function RepositoryRow({ t }: { t: Translate }) {
  return (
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
        aria-label={t('settings.github.starAria')}>
        <IconStar size={13} /><span>{t('settings.github.star')}</span>
      </a>
    </div>
  )
}
