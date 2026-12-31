import { createElement as h, useState } from 'react'
import type { Translate } from '../model'
import { IconSettings } from '../icons'

interface SettingsButtonProps {
  t: Translate
  client?: { get(name: string): unknown }
  className?: string
}

/**
 * The conversation gear is a jump, never a second settings surface. It opens
 * DSH's bundle settings when plugin navigation exists; otherwise it explains
 * where the settings moved in a small non-modal note.
 */
export function SettingsButton({ t, client, className }: SettingsButtonProps) {
  const [hint, setHint] = useState(false)
  const jump = (): void => {
    try {
      const navigation = client?.get('pluginNavigation') as { openBundle?: (id: string) => void } | undefined
      if (typeof navigation?.openBundle === 'function') {
        navigation.openBundle('dsh-hive-link')
        return
      }
    } catch {
      // Fall through to the explanation below.
    }
    setHint(true)
  }
  return (
    <span className="hv-gear">
      <button
        type="button"
        className={className ?? 'hv-pillbtn'}
        onClick={jump}
        aria-label={t('settings.open')}
        title={t('settings.open')}
        aria-describedby={hint ? 'hv-gear-hint' : undefined}
      >
        <IconSettings size={15} />
      </button>
      {hint ? (
        <span className="hv-gear-hint" id="hv-gear-hint" role="status">
          <span>{t('settings.gearJump.missing')}</span>
          <button type="button" onClick={() => setHint(false)}>{t('settings.gearJump.dismiss')}</button>
        </span>
      ) : null}
    </span>
  )
}
