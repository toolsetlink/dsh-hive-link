/**
 * Compatibility shim for the Client `remote.session` history faces.
 *
 * 0.2.0 and 0.2.1 expose `page`, 0.2.2+ expose `events`. The namespace is an
 * optional service seam: capture it through a deferred inject when the host
 * provides one, and keep a guarded fallback for older or test contexts.
 *
 * DSH 0.4.0 renamed the Cordis associated service key from `remote.session`
 * to `remote:session` (property access stays `remote.session`). Inject the new
 * key first and keep the legacy key for hosts that predate the rename.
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

import { asRecord } from '../shared/value'

type ClientLike = { get(name: string): unknown }
type InjectorLike = { inject(deps: string[], callback: (scope: any) => void | (() => void)): unknown }

/** Service keys for the Session Remote namespace, newest first. */
const SESSION_SERVICE_KEYS = ['remote:session', 'remote.session'] as const

/**
 * Captured namespaces are keyed by the client context that owns them. A second
 * plugin mount or a second page instance therefore never inherits another
 * client's history face, which the former module-level singleton allowed.
 */
const bound = new WeakMap<ClientLike, SessionRemoteLike>()

/** Keep only callable methods, bound to the namespace object that owns them. */
export function asSessionRemote(value: unknown): SessionRemoteLike | undefined {
  const source = asRecord(value)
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
 * `remote:session` as an injectable service still gets its root property read.
 */
export function sessionRemoteOf(client?: ClientLike): SessionRemoteLike | undefined {
  if (client !== undefined) {
    const captured = bound.get(client)
    if (captured !== undefined) return captured
  }
  try {
    return asSessionRemote(asRecord(client?.get('remote'))?.session)
  } catch {
    return undefined
  }
}

/**
 * Register an optional dependency on the Session Remote namespace. The callback
 * may never run on a host without that seam; the root fallback remains. It also
 * never blocks plugin activation because this is not part of `export inject`.
 * Both the 0.4.0+ service key and the legacy key are attempted; hosts that
 * normalize one to the other simply invoke both callbacks with the same face.
 */
export function bindSessionRemote(ctx: ClientLike & InjectorLike): void {
  for (const key of SESSION_SERVICE_KEYS) {
    try {
      ctx.inject(['remote', key], scope => {
        let next: SessionRemoteLike | undefined
        try {
          next = asSessionRemote(asRecord(scope?.remote)?.session)
        } catch {
          next = undefined
        }
        if (next === undefined) return
        // A host that still accepts both keys runs both callbacks; keep the
        // first captured namespace for this client so teardown stays tied to
        // one injection.
        if (!bound.has(ctx)) bound.set(ctx, next)
        return () => { if (bound.get(ctx) === next) bound.delete(ctx) }
      })
    } catch {
      // Deferred injection is best-effort; the guarded fallback above stays usable.
    }
  }
}
