import { Fragment, createElement as h, useEffect, useSyncExternalStore } from 'react'
import type { Translate } from '../model'
import { versionCheck, type UpdateInfo } from '../update'
import { HIVE_RELEASES_URL, HIVE_VERSION, openPluginUpdate } from '../version'
import type { ClientCtxLike } from './HiveView'

export function useUpdateInfo(): UpdateInfo {
  const info = useSyncExternalStore(versionCheck.subscribe, versionCheck.getSnapshot, versionCheck.getSnapshot)
  useEffect(() => { void versionCheck.check() }, [])
  return info
}

export function VersionSection({ t, client, info }: {
  t: Translate
  client?: ClientCtxLike
  /** Supplied by render tests; the running app reads the shared update checker. */
  info?: UpdateInfo
}) {
  const live = useUpdateInfo()
  const current = info ?? live
  const latest = current.latest

  return (
    <section className="hv-settings-section hv-version-section" aria-labelledby="hv-settings-version-title">
      <div className="hv-version-copy">
        <h3 id="hv-settings-version-title" className="hv-settings-subtitle">{t('settings.version')}</h3>
        <p className="hv-version-current">
          <span>{t('settings.version.current')}</span>
          <strong className="hv-version-number">v{HIVE_VERSION}</strong>
        </p>
      </div>
      <div className={`hv-version-status is-${current.state}`} aria-live="polite">
        {current.state === 'available' && latest ? (
          <a className="hv-version-available" href={HIVE_RELEASES_URL} target="_blank" rel="noopener noreferrer"
            onClick={event => openPluginUpdate(client, event)}>
            <span>{t('settings.version.available', { version: latest })}</span>
            <span className="hv-version-action">{t('settings.version.view')}<span aria-hidden="true"> ↗</span></span>
          </a>
        ) : current.state === 'current' ? (
          <span>{t('settings.version.upToDate')}</span>
        ) : current.state === 'unavailable' ? (
          <>
            <span>{t('settings.version.unavailable')}</span>
            <button type="button" className="hv-version-retry" onClick={() => { void versionCheck.check(true) }}>
              {t('settings.version.retry')}
            </button>
          </>
        ) : (
          <span>{t('settings.version.checking')}</span>
        )}
      </div>
    </section>
  )
}
