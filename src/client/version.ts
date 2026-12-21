import { version } from '../../package.json'

export const HIVE_VERSION = version
export const HIVE_RELEASES_URL = 'https://github.com/toolsetlink/dsh-hive-link/releases/latest'

interface ClickModifiers {
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  preventDefault(): void
}

interface ClientNavigation {
  get(name: string): unknown
}

/**
 * Open DSH's bundle details for Hive when the host exposes plugin navigation.
 * Modified clicks and hosts without that service keep the regular release link.
 */
export function openPluginUpdate(client: ClientNavigation | undefined, event: ClickModifiers): void {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  try {
    const navigation = client?.get('pluginNavigation') as { openBundle?: (id: string) => void } | undefined
    if (!navigation?.openBundle) return
    navigation.openBundle('dsh-hive-link')
    event.preventDefault()
  } catch {
    // The release page remains available when the host cannot open plugin details.
  }
}
