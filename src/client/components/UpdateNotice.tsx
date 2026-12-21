import { createElement as h, useEffect } from 'react'
import type { Translate } from '../model'
import { versionCheck } from '../update'
import { HIVE_RELEASES_URL, openPluginUpdate } from '../version'
import { useUpdateInfo } from './VersionSection'
import type { ClientCtxLike } from './HiveView'

export function UpdateNotice({ client, t }: { client: ClientCtxLike; t: Translate }) {
  const update = useUpdateInfo()
  useEffect(() => {
    const timer = window.setInterval(() => { if (!document.hidden) void versionCheck.check() }, 60000)
    return () => { window.clearInterval(timer) }
  }, [])

  if (update.state !== 'available' || !update.latest) return null
  return (
    <div className="hv-update" role="status">
      <a href={HIVE_RELEASES_URL} target="_blank" rel="noopener noreferrer"
        onClick={event => openPluginUpdate(client, event)}>
        <span aria-hidden="true">↑</span>{t('update.available', { version: update.latest })}
      </a>
    </div>
  )
}
