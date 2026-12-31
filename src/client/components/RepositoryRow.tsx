import { createElement as h } from 'react'
import type { Translate } from '../model'
import { IconGitHub, IconStar } from '../icons'
import { HIVE_REPOSITORY_URL } from '../themes'

/** Repository row shown in the settings card's Help & about group. */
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
