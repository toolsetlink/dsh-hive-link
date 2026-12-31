import { createElement as h, useEffect, useState } from 'react'
import type { Translate } from '../model'
import { IconStar } from '../icons'
import { HIVE_REPOSITORY_URL } from '../themes'
import { settingsSeen } from '../guide'
import {
  STAR_PROMPT_EXPOSURE_MS,
  claimStarInvite,
  dismissStarPrompt,
  markStarPromptShown,
  markStarPromptStarred,
  snoozeStarPrompt,
} from '../starPrompt'

export type StarSurface = 'settings' | 'about'

/**
 * Inline Star invitation (never a modal). It appears at most once per 30 days
 * and at most once per page load, and is only counted after staying visible for
 * the exposure window. The onboarding guide used to gate it; that guide is gone
 * in 0.7.1, so the monthly claim alone decides.
 */
export function StarInvite({ t, surface }: { t: Translate; surface: StarSurface }) {
  const [open, setOpen] = useState(() => settingsSeen() && claimStarInvite())
  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => markStarPromptShown(), STAR_PROMPT_EXPOSURE_MS)
    return () => window.clearTimeout(timer)
  }, [open])
  if (!open) return null
  const close = (): void => setOpen(false)
  const star = (): void => {
    markStarPromptStarred()
    close()
  }
  return (
    <aside className="hv-star-invite" role="status" data-surface={surface}>
      <p className="hv-star-invite-title">{t('star.title')}</p>
      <p className="hv-star-invite-body">{t('star.body')}</p>
      <div className="hv-star-invite-actions">
        <a className="hv-star-invite-go" href={HIVE_REPOSITORY_URL} target="_blank" rel="noopener noreferrer" onClick={star}>
          <IconStar size={13} />
          <span>{t('star.cta')}</span>
          <span className="hv-settings-sr">{t('common.external')}</span>
        </a>
        <button type="button" className="hv-star-invite-link" onClick={() => { snoozeStarPrompt(); close() }}>
          {t('star.later')}
        </button>
        <button type="button" className="hv-star-invite-link" onClick={() => { dismissStarPrompt(); close() }}>
          {t('star.never')}
        </button>
      </div>
    </aside>
  )
}
