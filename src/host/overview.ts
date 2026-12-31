import {
  aggregateHiveOverview,
  normalizeOverviewRange,
  summarizeHiveSession,
  type HiveOverviewFilters,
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
  snapshot(range: OverviewRange, options?: { refresh?: boolean; filters?: HiveOverviewFilters }): HiveOverviewResult
  whenIdle(): Promise<void>
}

interface CachedSummary {
  summary: HiveOverviewSession
  createdAt: number
  /** When this summary was read, used to reuse live sessions inside one TTL. */
  readAt: number
}

const scanTtl = 15000
const errorBackoff = 5000
const maxSessions = 250
const concurrency = 4

/** Thrown when one session read outlives its share of the scan budget. */
class ScanTimeout extends Error {}

export interface OverviewLimits {
  /** Time one session may take before it is reported as stalled. */
  sessionBudgetMs?: number
  /** Time a whole scan may take before remaining sessions are skipped. */
  scanBudgetMs?: number
}

/**
 * Lazy, in-memory overview collector. It reads the persisted Session logs that
 * DSH already owns (never a private copy of chat text) and keeps only compact
 * per-day counts. A scan fills the cache progressively so the page can render
 * partial colonies immediately while the rest are being counted.
 */
export function createOverviewService(
  query: OverviewSessionQuery,
  now: () => number = Date.now,
  limits: OverviewLimits = {},
): OverviewService {
  const cache = new Map<string, CachedSummary>()
  const sessionBudgetMs = limits.sessionBudgetMs ?? 1500
  const scanBudgetMs = limits.scanBudgetMs ?? 8000
  let inflight: Promise<void> | undefined
  let lastScan = 0
  let generatedAt = 0
  let scanned = 0
  let total = 0
  let failed = 0
  let truncated = false
  let stalledSessions = 0
  let fullReads = 0
  let lastError: string | undefined

  async function scan(): Promise<void> {
    lastError = undefined
    const deadline = now() + scanBudgetMs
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
    let stalled = 0
    let reads = 0

    async function worker(): Promise<void> {
      while (index < targets.length) {
        const record = targets[index]
        index += 1
        if (record === undefined) continue
        const header = record.header
        const cached = cache.get(header.id)
        const sameSession = cached !== undefined
          && cached.createdAt === header.createdAt
          && cached.summary.cwd === header.cwd
        // Live sessions used to be re-read on every scan. Reuse them inside the
        // same TTL instead: the front end polls while warming, so this is the
        // difference between one read and six.
        const reusable = sameSession && (!record.live || now() - cached.readAt < scanTtl)
        if (!reusable) {
          const budget = Math.min(sessionBudgetMs, deadline - now())
          if (budget <= 0) {
            stalled += 1
            completed += 1
            scanned = completed
            continue
          }
          try {
            const snapshot = await readWithin(header.id, budget)
            const summary = summarizeHiveSession(
              { ...snapshot.session, id: header.id },
              snapshot.inheritedEventCount,
              snapshot.events,
            )
            reads += 1
            if (summary === null) cache.delete(header.id)
            else cache.set(header.id, { summary, createdAt: snapshot.session.createdAt, readAt: now() })
          } catch (error) {
            if (error instanceof ScanTimeout) stalled += 1
            else failures += 1
            failed = failures
          }
        }
        completed += 1
        scanned = completed
      }
    }

    async function readWithin(id: string, budget: number): Promise<OverviewReadSnapshot> {
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        return await Promise.race([
          query.readSession(id),
          new Promise<never>((_resolve, reject) => {
            timer = setTimeout(() => reject(new ScanTimeout()), budget)
          }),
        ])
      } finally {
        if (timer !== undefined) clearTimeout(timer)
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
    stalledSessions = stalled
    fullReads = reads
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
        stalledSessions,
        fullReads,
        ...(lastError === undefined ? {} : { lastError }),
        ...(options.filters === undefined ? {} : { filters: options.filters }),
      })
    },
    whenIdle(): Promise<void> {
      return inflight ?? Promise.resolve()
    },
  }
}

/**
 * Read the optional aggregation filters from a request body. Only known keys
 * with a non-empty string value survive, so a hostile body cannot inject a
 * predicate into the aggregation layer.
 */
export function overviewFiltersOf(value: unknown): HiveOverviewFilters | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const cwd = (value as Record<string, unknown>).cwd
  return typeof cwd === 'string' && cwd !== '' ? { cwd } : undefined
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
    const filters = overviewFiltersOf(body.filters)
    const result = service.snapshot(normalizeOverviewRange(body.range), {
      refresh: body.refresh === true,
      ...(filters === undefined ? {} : { filters }),
    })
    return Response.json(result, { headers: { 'cache-control': 'no-store' } })
  }
}
