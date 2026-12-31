import { createElement as h, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { Translate } from '../model'
import {
  HIVE_SIDEBAR_ICONS,
  settingsOf,
  type ConfigScope,
  type HiveSettingKey,
  type HiveSettings,
  type HiveSidebarIcon,
  getMigrationReport,
  DEFAULT_SETTINGS,
} from '../config'
import { REPLAY_SPEEDS, normalizeReplaySpeed } from '../preferences'
import { CURRENT_THEME_ID, THEME_BUG_URL, THEME_GUIDE_URL, THEME_ISSUES_URL, THEME_PROPOSAL_URL, themeOf } from '../themes'
import { bundleSizeOf, inspectCapabilities, logCapabilities } from '../capabilities'
import { getSceneLabels, markSettingsSeen, setSceneLabels, subscribeSceneLabels, type SceneLabels } from '../guide'
import type { ClientCtxLike } from './hive/hooks'
import { HiveNavGlyph } from './HiveNavIcon'
import { GardenMark } from './GardenView'
import { AboutFold } from './AboutSection'

const RESET_KEYS = ['sidebarPanel', 'sidebarIcon', 'sound', 'volume', 'replaySpeed'] as const
const SCENE_LABEL_CHOICES: readonly SceneLabels[] = ['auto', 'on', 'off']

function keyLabel(t: Translate, key: HiveSettingKey): string {
  if (key === 'sidebarPanel') return t('config.sidebarPanel')
  if (key === 'sidebarIcon') return t('config.iconStyle')
  if (key === 'sound') return t('settings.sound')
  if (key === 'volume') return t('settings.volume')
  if (key === 'replaySpeed') return t('settings.replaySpeed')
  return t('theme.name')
}

/**
 * The single Hive settings surface, rendered by DSH on the Settings page and on
 * the plugin row. DSH owns persistence through `configForms`; this card only
 * reads the served scope, writes one field at a time and explains where the
 * value came from.
 *
 * The card is grouped by what the user is trying to change, not by widget type:
 * entry & icon, theme, sound & replay, help & about, diagnostics. Only the
 * groups carry a divider, so a group reads as one block instead of a stack of
 * isolated rows.
 */
export function ConfigCard({ t, scope, client }: { t: Translate; scope: ConfigScope; client?: ClientCtxLike }) {
  const subscribe = useCallback((listener: () => void) => {
    const off = scope.subscribe?.(listener)
    return typeof off === 'function' ? off : () => {}
  }, [scope])
  const snapshot = useCallback(() => JSON.stringify(settingsOf(scope.getSnapshot?.()?.value)), [scope])
  const raw = useSyncExternalStore(subscribe, snapshot, snapshot)
  const settings = useMemo(() => JSON.parse(raw) as HiveSettings, [raw])
  const writable = typeof scope.set === 'function'
  const [saving, setSaving] = useState<HiveSettingKey | null>(null)
  const [failed, setFailed] = useState<HiveSettingKey | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const cancelReset = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (confirmReset) cancelReset.current?.focus()
  }, [confirmReset])
  const [resetNote, setResetNote] = useState<string | null>(null)
  const [noticeClosed, setNoticeClosed] = useState(false)
  const sceneLabels = useSyncExternalStore(subscribeSceneLabels, getSceneLabels, getSceneLabels)
  useEffect(() => { markSettingsSeen() }, [])
  const migration = getMigrationReport()
  const capabilities = inspectCapabilities(client)
  const enabledCapabilities = capabilities.filter(capability => capability.enabled).length
  const bundle = bundleSizeOf()
  const bundleText = bundle === undefined ? '—' : `${(bundle.bytes / 1024).toFixed(1)} KB`
  const theme = themeOf(CURRENT_THEME_ID)

  const persist = async (key: HiveSettingKey, value: unknown): Promise<boolean> => {
    if (typeof scope.set !== 'function') {
      setFailed(key)
      return false
    }
    setSaving(key)
    setFailed(null)
    try {
      const pending = scope.set(key, value)
      if (pending !== null && typeof pending === 'object' && 'then' in pending) {
        const settled = await (pending as Promise<unknown>)
        if (settled === false) {
          setFailed(key)
          return false
        }
      }
      return true
    } catch {
      setFailed(key)
      return false
    } finally {
      setSaving(null)
    }
  }

  const reset = async (): Promise<void> => {
    setConfirmReset(false)
    let ok = 0
    let bad = 0
    for (const key of RESET_KEYS) {
      const done = await persist(key, DEFAULT_SETTINGS[key])
      if (done) ok += 1
      else bad += 1
    }
    setResetNote(bad === 0 ? t('config.reset.result', { n: ok }) : t('config.reset.resultFailed', { n: ok, m: bad }))
  }

  const notice = ((): { tone: 'info' | 'warn'; text: string } | null => {
    if (noticeClosed) return null
    if (!writable) return { tone: 'warn', text: t('config.migrate.readonly') }
    if (migration === null || migration.state === 'none') return null
    if (migration.state === 'ok') {
      const list = migration.migrated.map(key => keyLabel(t, key)).join(' · ')
      return { tone: 'info', text: t('config.migrate.ok', { list }) }
    }
    if (migration.state === 'partial') return { tone: 'warn', text: t('config.migrate.partial') }
    if (migration.state === 'reset') return { tone: 'warn', text: t('config.migrate.reset') }
    return { tone: 'warn', text: t('config.migrate.readonly') }
  })()

  const stateLine = failed !== null ? t('config.failed') : saving !== null ? t('config.saving') : resetNote ?? t('config.note')

  return (
    <section className="hv-cfg" aria-labelledby="hv-cfg-title">
      <header className="hv-cfg-head">
        <span className="hv-cfg-mark" aria-hidden="true"><HiveNavGlyph icon={settings.sidebarIcon} size={32} /></span>
        <div className="hv-cfg-heading">
          <h3 id="hv-cfg-title">{t('config.title')}</h3>
          <p>{t('config.lead')}</p>
        </div>
        <em className={`hv-cfg-source${writable ? ' is-synced' : ''}`}>
          {t(writable ? 'config.source.synced' : 'config.source.local')}
        </em>
      </header>

      {notice === null ? null : (
        <p className={`hv-cfg-notice is-${notice.tone}`} role={notice.tone === 'warn' ? 'alert' : 'status'}>
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNoticeClosed(true)}>{t('config.dismiss')}</button>
        </p>
      )}

      <section className="hv-cfg-group" aria-labelledby="hv-cfg-group-entry">
        <h4 id="hv-cfg-group-entry" className="hv-cfg-grouptitle">{t('config.group.entry')}</h4>
        <div className="hv-cfg-row">
          <div className="hv-cfg-copy">
            <span className="hv-cfg-label">
              <strong>{t('config.sidebarPanel')}</strong>
              <em className="hv-cfg-badge">{t('config.defaultOn')}</em>
            </span>
            <span>{t('config.sidebarPanel.hint')}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.sidebarPanel}
            aria-label={t('config.sidebarPanel')}
            className={`hv-cfg-switch${settings.sidebarPanel ? ' is-on' : ''}`}
            disabled={saving === 'sidebarPanel'}
            onClick={() => { void persist('sidebarPanel', !settings.sidebarPanel) }}
          >
            <i />
          </button>
        </div>

        <div className="hv-cfg-iconblock">
          <div className="hv-cfg-iconcopy">
            <strong>{t('config.iconStyle')}</strong>
            <span>{t('config.iconStyle.hint')}</span>
          </div>
          <div className="hv-cfg-iconoptions" role="radiogroup" aria-label={t('config.iconStyle')}>
            {HIVE_SIDEBAR_ICONS.map(option => {
              const selected = option === settings.sidebarIcon
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`hv-cfg-iconoption${selected ? ' is-active' : ''}`}
                  disabled={saving === 'sidebarIcon'}
                  onClick={() => { if (!selected) void persist('sidebarIcon', option as HiveSidebarIcon) }}
                >
                  <span className="hv-cfg-iconpreview"><HiveNavGlyph icon={option} size={28} /></span>
                  <span className="hv-cfg-iconname">{t(`config.icon.${option}`)}</span>
                  <span className="hv-cfg-iconcheck" aria-hidden="true">{selected ? '✓' : ''}</span>
                </button>
              )
            })}
          </div>
        </div>

      </section>

      <section className="hv-cfg-group" aria-labelledby="hv-cfg-group-theme">
        <h4 id="hv-cfg-group-theme" className="hv-cfg-grouptitle">{t('config.group.theme')}</h4>
        <div className="hv-cfg-theme">
          <span className="hv-cfg-thememark" aria-hidden="true"><GardenMark size={28} /></span>
          <span className="hv-cfg-themecopy">
            <span className="hv-cfg-label">
              <strong>{t(theme?.nameKey ?? 'theme.name')}</strong>
              <em className="hv-cfg-badge">{t('settings.theme.current')}</em>
            </span>
            <span>{t(theme?.taglineKey ?? 'theme.sunlit.tagline')}</span>
          </span>
          <a className="hv-cfg-themelink" href={THEME_GUIDE_URL} target="_blank" rel="noopener noreferrer">
            {t('settings.theme.add')}
            <span className="hv-settings-sr">{t('settings.theme.external')}</span>
          </a>
        </div>

        <div className="hv-cfg-row">
          <div className="hv-cfg-copy">
            <span className="hv-cfg-label"><strong>{t('settings.sceneLabels')}</strong></span>
            <span>{t('settings.sceneLabels.hint')}</span>
          </div>
          <div className="hv-cfg-segmented" role="radiogroup" aria-label={t('settings.sceneLabels')}>
            {SCENE_LABEL_CHOICES.map(value => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={sceneLabels === value}
                className={`hv-cfg-segment${sceneLabels === value ? ' is-on' : ''}`}
                onClick={() => setSceneLabels(value)}
              >
                {t(`scene.labels.${value}`)}
              </button>
            ))}
          </div>
        </div>

        <p className="hv-cfg-links">
          <a href={THEME_PROPOSAL_URL} target="_blank" rel="noopener noreferrer">{t('settings.theme.propose')}<span className="hv-settings-sr">{t('settings.theme.external')}</span></a>
          <span aria-hidden="true">·</span>
          <a href={THEME_BUG_URL} target="_blank" rel="noopener noreferrer">{t('settings.theme.report')}<span className="hv-settings-sr">{t('settings.theme.external')}</span></a>
          <span aria-hidden="true">·</span>
          <a href={THEME_ISSUES_URL} target="_blank" rel="noopener noreferrer">{t('settings.theme.issues')}<span className="hv-settings-sr">{t('settings.theme.external')}</span></a>
        </p>
      </section>

      <section className="hv-cfg-group" aria-labelledby="hv-cfg-group-playback">
        <h4 id="hv-cfg-group-playback" className="hv-cfg-grouptitle">{t('config.group.playback')}</h4>
        <div className="hv-cfg-row">
          <div className="hv-cfg-copy">
            <span className="hv-cfg-label"><strong>{t('settings.sound')}</strong></span>
            <span>{t('settings.sound.hint')}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.sound}
            aria-label={t('settings.sound')}
            className={`hv-cfg-switch${settings.sound ? ' is-on' : ''}`}
            disabled={saving === 'sound'}
            onClick={() => { void persist('sound', !settings.sound) }}
          >
            <i />
          </button>
        </div>

        <div className="hv-cfg-row is-slider">
          <label className="hv-cfg-copy" htmlFor="hv-cfg-volume">
            <span className="hv-cfg-label"><strong>{t('settings.volume')}</strong><em className="hv-cfg-value">{Math.round(settings.volume * 100)}%</em></span>
          </label>
          <input
            id="hv-cfg-volume"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            disabled={!settings.sound || saving === 'volume'}
            aria-label={t('settings.volume')}
            onChange={event => { void persist('volume', Number(event.target.value)) }}
          />
        </div>

        <div className="hv-cfg-row">
          <div className="hv-cfg-copy">
            <span className="hv-cfg-label"><strong>{t('settings.replaySpeed')}</strong></span>
            <span>{t('settings.replaySpeed.hint')}</span>
          </div>
          <select
            className="hv-cfg-select"
            value={normalizeReplaySpeed(settings.replaySpeed)}
            aria-label={t('settings.replaySpeed')}
            disabled={saving === 'replaySpeed'}
            onChange={event => { void persist('replaySpeed', Number(event.target.value)) }}
          >
            {REPLAY_SPEEDS.map(value => <option key={value} value={value}>{value}×</option>)}
          </select>
        </div>
      </section>

      <section className="hv-cfg-group" aria-labelledby="hv-cfg-group-help">
        <h4 id="hv-cfg-group-help" className="hv-cfg-grouptitle">{t('config.group.helpAbout')}</h4>
        <AboutFold t={t} client={client} />
      </section>

      <details className="hv-cfg-group hv-diag" onToggle={event => {
        if (event.currentTarget.open) logCapabilities(client, true)
      }}>
        <summary className="hv-cfg-grouptitle hv-diag-summary">
          <span>{t('config.group.diagnostics')}</span>
          <span className="hv-diag-meta">
            {t('config.diagnostics.summary', { size: bundleText, n: enabledCapabilities })}
          </span>
        </summary>
        <p className="hv-cfg-hint">{t('settings.diagnostics.lead')}</p>
        <dl className="hv-diag-list">
          <div className="hv-diag-row">
            <dt>{t('config.diagnostics.source')}</dt>
            <dd className={writable ? 'is-on' : 'is-off'}>{t(writable ? 'config.source.synced' : 'config.source.local')}</dd>
          </div>
          <div className="hv-diag-row">
            <dt>{t('config.diagnostics.migration')}</dt>
            <dd>{migration === null ? '—' : t(`config.migrate.state.${migration.state}`)}</dd>
          </div>
          <div className="hv-diag-row">
            <dt>{t('settings.diagnostics.bundle')}</dt>
            <dd>{bundleText}</dd>
          </div>
          {capabilities.map(capability => (
            <div key={capability.id} className="hv-diag-row">
              <dt>{t(`capability.${capability.id}`)}</dt>
              <dd className={capability.enabled ? 'is-on' : 'is-off'}>{t(capability.enabled ? 'settings.diagnostics.on' : 'settings.diagnostics.off')}</dd>
            </div>
          ))}
        </dl>
      </details>

      <footer className="hv-cfg-foot">
        {confirmReset ? (
          <div className="hv-cfg-confirm" role="group" aria-label={t('config.reset')}>
            <p>{t('config.reset.confirm')}</p>
            <div className="hv-cfg-confirmactions">
              <button ref={cancelReset} type="button" className="hv-cfg-btn" onClick={() => setConfirmReset(false)}>{t('config.reset.cancel')}</button>
              <button type="button" className="hv-cfg-btn is-danger" onClick={() => { void reset() }}>{t('config.reset.apply')}</button>
            </div>
          </div>
        ) : (
          <button type="button" className="hv-cfg-btn" onClick={() => setConfirmReset(true)}>{t('config.reset')}</button>
        )}
        <p className={`hv-cfg-note${failed !== null ? ' is-error' : ''}`} role={failed !== null ? 'alert' : 'status'}>{stateLine}</p>
      </footer>
    </section>
  )
}
