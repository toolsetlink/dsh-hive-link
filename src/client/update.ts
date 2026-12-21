const hour = 60 * 60 * 1000
const retryAfterFailure = 60 * 1000
const endpoint = 'api/dsh-hive-link/version'

export type UpdateState = 'idle' | 'checking' | 'current' | 'available' | 'unavailable'

export interface UpdateInfo {
  readonly state: UpdateState
  readonly latest: string | null
}

export type UpdateFetcher = (
  url: string,
  init: { method: 'POST'; signal: AbortSignal },
) => Promise<Response>

const initial: UpdateInfo = { state: 'idle', latest: null }

/**
 * Shares one lightweight npm version check between the garden notice and the
 * settings dialog. A successful result is cached for an hour; a failure backs
 * off for a minute and can always be retried explicitly from Settings.
 */
export function createUpdateChecker(fetcher: UpdateFetcher = (url, init) => fetch(url, init), now: () => number = Date.now) {
  let snapshot: UpdateInfo = initial
  let expires = 0
  let pending: Promise<void> | undefined
  const listeners = new Set<() => void>()

  const publish = (next: UpdateInfo): void => {
    snapshot = next
    for (const listener of [...listeners]) listener()
  }

  async function lookup(): Promise<void> {
    try {
      const response = await fetcher(endpoint, { method: 'POST', signal: AbortSignal.timeout(10000) })
      if (!response.ok) throw new Error('Version check failed')
      const data = await response.json() as { latest?: unknown } | null
      const latest = typeof data?.latest === 'string' ? data.latest : null
      expires = now() + hour
      publish(latest ? { state: 'available', latest } : { state: 'current', latest: null })
    } catch {
      expires = now() + retryAfterFailure
      publish({ state: 'unavailable', latest: null })
    }
  }

  function check(force = false): Promise<void> {
    if (pending) return pending
    if (!force && snapshot.state !== 'idle' && now() < expires) return Promise.resolve()
    if (snapshot.state !== 'current' && snapshot.state !== 'available') {
      publish({ state: 'checking', latest: null })
    }
    pending = lookup().finally(() => { pending = undefined })
    return pending
  }

  return {
    getSnapshot: (): UpdateInfo => snapshot,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    check,
  }
}

export type UpdateChecker = ReturnType<typeof createUpdateChecker>

export const versionCheck = createUpdateChecker()
