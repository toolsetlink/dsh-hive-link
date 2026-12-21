/**
 * Compatibility shim for the Client `remote.session` history faces.
 *
 * 0.2.0 and 0.2.1 expose `page`, 0.2.2+ expose `events`. The namespace is an
 * optional service seam: capture it through a deferred inject when the host
 * provides one, and keep a guarded fallback for older or test contexts.
 */
export interface HistoryEventLike {
  seq: number
  time: number
  type: string
  data: unknown
  surfaceOp?: unknown
}

export interface HistoryRecordLike {
  event: HistoryEventLike
}

export interface HistoryPageLike {
  cursor?: number
  records: HistoryRecordLike[]
  hasMore: boolean
}

export type HistoryAddress =
  | { kind: 'session'; sessionId: string }
  | { kind: 'subagent'; parentSessionId: string; childSessionId: string; mode: 'unknown' }

export interface HistoryRequest {
  address: HistoryAddress
  maxMessages: number
  throughSeq?: number
  beforeSeq?: number
}

export interface SessionRemoteLike {
  events?: (request: HistoryRequest, signal: AbortSignal) => Promise<unknown> | unknown
  page?: (request: HistoryRequest, signal: AbortSignal) => Promise<unknown> | unknown
  follow?: (request: { address: HistoryAddress; maxMessages?: number }, signal: AbortSignal) => AsyncIterable<unknown>
}

type ClientLike = { get(name: string): unknown }
type InjectorLike = { inject(deps: string[], callback: (scope: any) => void | (() => void)): unknown }

let bound: SessionRemoteLike | undefined

function recordOf(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

/** Keep only callable methods, bound to the namespace object that owns them. */
export function asSessionRemote(value: unknown): SessionRemoteLike | undefined {
  const source = recordOf(value)
  if (source === null) return undefined
  const remote: SessionRemoteLike = {}
  if (typeof source.events === 'function') remote.events = source.events.bind(value)
  if (typeof source.page === 'function') remote.page = source.page.bind(value)
  if (typeof source.follow === 'function') remote.follow = source.follow.bind(value)
  return remote.events !== undefined || remote.page !== undefined || remote.follow !== undefined ? remote : undefined
}

/**
 * Resolve the history face for one request. A deferred service seam wins over
 * the guarded root fallback, so an older host that does not expose
 * `remote.session` as an injectable service still gets its root property read.
 */
export function sessionRemoteOf(client?: ClientLike): SessionRemoteLike | undefined {
  if (bound !== undefined) return bound
  try {
    return asSessionRemote(recordOf(client?.get('remote'))?.session)
  } catch {
    return undefined
  }
}

/**
 * Register an optional dependency on the Session Remote namespace. The callback
 * may never run on a host without that seam; the root fallback remains. It also
 * never blocks plugin activation because this is not part of `export inject`.
 */
export function bindSessionRemote(ctx: InjectorLike): void {
  try {
    ctx.inject(['remote', 'remote.session'], scope => {
      let next: SessionRemoteLike | undefined
      try {
        next = asSessionRemote(recordOf(scope?.remote)?.session)
      } catch {
        next = undefined
      }
      if (next === undefined) return
      bound = next
      return () => { if (bound === next) bound = undefined }
    })
  } catch {
    // Deferred injection is best-effort; the guarded fallback above stays usable.
  }
}

/** Test seam: forget a captured namespace instance between plugin mounts. */
export function resetSessionRemote(): void {
  bound = undefined
}
