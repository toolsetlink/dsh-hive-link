import { createElement as h } from 'react'
import type { Translate } from '../model'
import { HIVE_LICENSE_URL } from '../themes'
import type { ClientCtxLike } from './hive/hooks'
import { RepositoryRow } from './RepositoryRow'
import { StarInvite } from './StarPrompt'
import { VersionSection } from './VersionSection'

/** Version, licence, repository, data note and the Star invitation. */
export function AboutFold({ t, client }: { t: Translate; client?: ClientCtxLike }) {
  return (
    <details className="hv-cfg-fold">
      <summary className="hv-cfg-foldsummary">{t('about.title')}</summary>
      <VersionSection t={t} client={client} />
      <dl className="hv-cfg-aboutrows">
        <div className="hv-cfg-aboutrow">
          <dt>{t('about.license')}</dt>
          <dd>
            <a href={HIVE_LICENSE_URL} target="_blank" rel="noopener noreferrer">
              Apache-2.0<span className="hv-settings-sr">{t('about.external')}</span>
            </a>
          </dd>
        </div>
      </dl>
      <RepositoryRow t={t} />
      <StarInvite t={t} surface="about" />
    </details>
  )
}
