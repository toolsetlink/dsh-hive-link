import { createElement as h, useEffect, useRef } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { Translate } from '../model'
import { HIVE_REPOSITORY_URL } from '../themes'
import { IconClose, IconGitHub, IconStar } from '../icons'

interface StarPromptProps {
  t: Translate
  onStar: () => void
  onLater: () => void
  onNever: () => void
}

/**
 * A small modal that appears on top of Hive settings. It is a real dialog:
 * initial focus goes to the GitHub Star link, Tab is trapped inside, and the
 * settings panel is made inert by its owner while this is open.
 */
export function StarPrompt({ t, onStar, onLater, onNever }: StarPromptProps) {
  const dialogRef = useRef<HTMLElement | null>(null)
  const starRef = useRef<HTMLAnchorElement | null>(null)

  useEffect(() => {
    starRef.current?.focus()
  }, [])

  const trapTab = (event: ReactKeyboardEvent<HTMLElement>): void => {
    if (event.key !== 'Tab') return
    const root = dialogRef.current
    if (root === null) return
    const nodes = Array.from(root.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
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

  return (
    <div className="hv-star-layer" role="presentation"
      onMouseDown={event => {
        event.stopPropagation()
        if (event.target === event.currentTarget) onLater()
      }}>
      <section ref={dialogRef} className="hv-star" role="dialog" aria-modal="true"
        aria-labelledby="hv-star-title" aria-describedby="hv-star-body" onKeyDown={trapTab}>
        <button type="button" className="hv-icon-btn hv-star-x" onClick={onLater}
          aria-label={t('star.close')} title={t('star.close')}>
          <IconClose size={18} />
        </button>
        <span className="hv-star-mark" aria-hidden="true"><IconGitHub size={26} /></span>
        <h2 id="hv-star-title" className="hv-star-title">{t('star.title')}</h2>
        <p id="hv-star-body" className="hv-star-body">{t('star.body')}</p>
        <p className="hv-star-repo">{HIVE_REPOSITORY_URL}</p>
        <a ref={starRef} className="hv-star-primary" href={HIVE_REPOSITORY_URL}
          target="_blank" rel="noopener noreferrer" onClick={onStar}>
          <IconStar size={14} />
          <span>{t('star.cta')}</span>
          <span className="hv-settings-sr">{t('common.external')}</span>
        </a>
        <div className="hv-star-foot">
          <button type="button" className="hv-star-later" onClick={onLater}>{t('star.later')}</button>
          <span aria-hidden="true">·</span>
          <button type="button" className="hv-star-never" onClick={onNever}>{t('star.never')}</button>
        </div>
      </section>
    </div>
  )
}
