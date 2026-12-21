import { createElement as h, useCallback, useState, useSyncExternalStore } from 'react'
import type { Translate } from '../model'
import {
  HIVE_SIDEBAR_ICONS,
  sidebarIconOf,
  sidebarPanelEnabled,
  type ConfigScope,
  type HiveSidebarIcon,
} from '../panelConfig'
import { HiveNavGlyph } from './HiveNavIcon'

/**
 * Native DSH Settings configuration card. DSH owns persistence through the
 * configForms scope; the card stays deliberately small: one sidebar switch
 * (default on) and one icon style selector.
 */
export function ConfigCard({ t, scope }: { t: Translate; scope: ConfigScope }) {
  const subscribe = useCallback((listener: () => void) => {
    const off = scope.subscribe?.(listener)
    return typeof off === 'function' ? off : () => {}
  }, [scope])
  const snapshot = useCallback(() => {
    const value = scope.getSnapshot?.()?.value
    return `${sidebarPanelEnabled(value)}:${sidebarIconOf(value)}`
  }, [scope])
  const state = useSyncExternalStore(subscribe, snapshot, snapshot)
  const enabled = state.startsWith('true:')
  const icon = state.slice(state.indexOf(':') + 1) as HiveSidebarIcon
  const [saving, setSaving] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const canSave = typeof scope.set === 'function' && saving === null

  const persist = async (key: 'sidebarPanel' | 'sidebarIcon', value: unknown): Promise<void> => {
    if (!canSave || typeof scope.set !== 'function') return
    setSaving(key)
    setFailed(false)
    try {
      const pending = scope.set(key, value)
      if (pending !== null && typeof pending === 'object' && 'then' in pending) {
        await (pending as Promise<unknown>)
      }
    } catch {
      setFailed(true)
    } finally {
      setSaving(null)
    }
  }
  const toggle = (): void => { void persist('sidebarPanel', !enabled) }
  const chooseIcon = (next: HiveSidebarIcon): void => {
    if (next !== icon) void persist('sidebarIcon', next)
  }

  return (
    <section className="hv-cfg" aria-labelledby="hv-cfg-title">
      <header className="hv-cfg-head">
        <span className="hv-cfg-mark" aria-hidden="true"><HiveNavGlyph icon={icon} size={32} /></span>
        <div className="hv-cfg-heading">
          <h3 id="hv-cfg-title">{t('config.title')}</h3>
          <p>{t('config.lead')}</p>
        </div>
      </header>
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
          aria-checked={enabled}
          aria-label={t('config.sidebarPanel')}
          className={`hv-cfg-switch${enabled ? ' is-on' : ''}`}
          disabled={!canSave || saving === 'sidebarPanel'}
          onClick={toggle}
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
            const selected = option === icon
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`hv-cfg-iconoption${selected ? ' is-active' : ''}`}
                disabled={!canSave}
                onClick={() => chooseIcon(option)}
              >
                <span className="hv-cfg-iconpreview"><HiveNavGlyph icon={option} size={28} /></span>
                <span className="hv-cfg-iconname">{t(`config.icon.${option}`)}</span>
                <span className="hv-cfg-iconcheck" aria-hidden="true">{selected ? '✓' : ''}</span>
              </button>
            )
          })}
        </div>
      </div>
      <p className={`hv-cfg-note${failed ? ' is-error' : ''}`} role={failed ? 'alert' : 'status'}>
        {failed ? t('config.failed') : saving !== null ? t('config.saving') : t('config.note')}
      </p>
    </section>
  )
}
