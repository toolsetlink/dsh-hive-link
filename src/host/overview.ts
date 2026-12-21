import {
  aggregateHiveOverview,
  normalizeOverviewRange,
  summarizeHiveSession,
  type HiveOverviewResult,
  type HiveOverviewSession,
  type HiveOverviewSessionHeader,
  type OverviewRange,
} from '../shared/overview'

export interface OverviewSessionRecord {
  header: HiveOverviewSessionHeader
  live: boolean
}

export interface OverviewReadSnapshot {
  session: HiveOverviewSessionHeader
  inheritedEventCount: number
  events: readonly unknown[]
}

export interface OverviewSessionQuery {
  listSessions(signal?: AbortSignal): Promise<readonly OverviewSessionRecord[]>
  readSession(sessionId: string): Promise<OverviewReadSnapshot>
}

export interface OverviewService {
  snapshot(range: OverviewRange, options?: { refresh?: boolean }): HiveOverviewResult
  whenIdle(): Promise<void>
}

interface CachedSummary {
  summary: HiveOverviewSession
  createdAt: number
  live: boolean
}

const scanTtl = 15000
const errorBackoff = 5000
const maxSessions = 250
const concurrency = 4

/**
 * Lazy, in-memory overview collector. It reads the persisted Session logs that
 * DSH already owns (never a private copy of chat text) and keeps only compact
 * per-day counts. A scan fills the cache progressively so the page can render
 * partial colonies immediately while the rest are being counted.
 */
export function createOverviewService(query: OverviewSessionQuery, now: () => number = Date.now): OverviewService {
  const cache = new Map<string, CachedSummary>()
  let inflight: Promise<void> | undefined
  let lastScan = 0
  let generatedAt = 0
  let scanned = 0
  let total = 0
  let failed = 0
  let truncated = false
  let lastError: string | undefined

  async function scan(): Promise<void> {
    lastError = undefined
    let records: readonly OverviewSessionRecord[]
    try {
      records = await query.listSessions()
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
      lastScan = now()
      return
    }
    total = records.length
    truncated = records.length > maxSessions
    const targets = records.slice(0, maxSessions)
    const keep = new Set(targets.map(record => record.header.id))
    let index = 0
    let completed = 0
    let failures = 0

    async function worker(): Promise<void> {
      while (index < targets.length) {
        const record = targets[index]
        index += 1
        if (record === undefined) continue
        const header = record.header
        const cached = cache.get(header.id)
        const reusable = cached !== undefined
          && !record.live
          && cached.createdAt === header.createdAt
          && cached.summary.cwd === header.cwd
        if (!reusable) {
          try {
            const snapshot = await query.readSession(header.id)
            const summary = summarizeHiveSession(
              { ...snapshot.session, id: header.id },
              snapshot.inheritedEventCount,
              snapshot.events,
            )
            if (summary === null) cache.delete(header.id)
            else cache.set(header.id, { summary, createdAt: snapshot.session.createdAt, live: record.live })
          } catch {
            failures += 1
            failed = failures
          }
        }
        completed += 1
        scanned = completed
      }
    }

    failed = 0
    try {
      await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, () => worker()))
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
    }
    for (const id of [...cache.keys()]) {
      if (!keep.has(id)) cache.delete(id)
    }
    scanned = targets.length
    failed = failures
    lastScan = now()
    generatedAt = lastScan
  }

  function ensureRefresh(force: boolean): Promise<void> {
    if (inflight !== undefined) return inflight
    if (!force && lastScan > 0) {
      const age = now() - lastScan
      if (age < scanTtl && (lastError === undefined || age < errorBackoff)) return Promise.resolve()
    }
    inflight = scan().finally(() => { inflight = undefined })
    return inflight
  }

  return {
    snapshot(rangeInput, options = {}): HiveOverviewResult {
      const range = normalizeOverviewRange(rangeInput)
      void ensureRefresh(options.refresh === true)
      const summaries = [...cache.values()].map(entry => entry.summary)
      return aggregateHiveOverview(summaries, range, {
        now: now(),
        generatedAt,
        warming: inflight !== undefined,
        scanned,
        total,
        failed,
        truncated,
        ...(lastError === undefined ? {} : { lastError }),
      })
    },
    whenIdle(): Promise<void> {
      return inflight ?? Promise.resolve()
    },
  }
}

export function overviewRoute(service: OverviewService) {
  return async (request: Request): Promise<Response> => {
    let body: Record<string, unknown> = {}
    try {
      const parsed: unknown = await request.json()
      if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed as Record<string, unknown>
    } catch {
      // An empty or malformed body gets the safe defaults.
    }
    const result = service.snapshot(normalizeOverviewRange(body.range), { refresh: body.refresh === true })
    return Response.json(result, { headers: { 'cache-control': 'no-store' } })
  }
}
