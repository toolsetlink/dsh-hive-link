import { useEffect, useRef, useState } from 'react'
import type { HiveOverviewFilters, HiveOverviewResult, OverviewRange } from '../../../shared/overview'
import { apiUrl } from '../../api'

async function requestOverview(
  range: OverviewRange,
  filters: HiveOverviewFilters | undefined,
  refresh: boolean,
  signal: AbortSignal,
): Promise<HiveOverviewResult> {
  const response = await fetch(apiUrl('overview'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ range, refresh, ...(filters === undefined ? {} : { filters }) }),
    signal,
  })
  if (!response.ok) throw new Error(`Overview request failed (${response.status})`)
  return await response.json() as HiveOverviewResult
}

export interface OverviewQuery {
  data: HiveOverviewResult | null
  loading: boolean
  error: string | null
  busy: boolean
  refresh: () => void
  retry: () => void
  /** Workspaces seen without a filter, used to build the filter menu. */
  workspaceOptions: { cwd: string; label: string }[]
}

const WORKSPACE_MEMORY = 20

/**
 * Overview request lifecycle: one request per range/filter, progressive polls
 * while the host is still scanning, and an explicit refresh that bypasses the
 * host scan cache. Extracted from the page so the page only composes cards.
 */
export function useOverviewQuery(
  range: OverviewRange,
  filters: HiveOverviewFilters | undefined,
  initialData?: HiveOverviewResult,
): OverviewQuery {
  const [data, setData] = useState<HiveOverviewResult | null>(initialData ?? null)
  const [loading, setLoading] = useState(initialData === undefined)
  const [error, setError] = useState<string | null>(null)
  const [generation, setGeneration] = useState(0)
  const [workspaces, setWorkspaces] = useState<{ cwd: string; label: string }[]>([])
  const forceNext = useRef(false)
  const requestSequence = useRef(0)
  const cwd = filters?.cwd

  useEffect(() => {
    let disposed = false
    let timer = 0
    const controller = new AbortController()
    const sequence = ++requestSequence.current
    const force = forceNext.current
    forceNext.current = false
    setError(null)
    setLoading(true)
    setData(current => current !== null && current.range === range ? current : null)

    async function poll(nextForce: boolean, attempt = 0): Promise<void> {
      try {
        const next = await requestOverview(range, filters, nextForce, controller.signal)
        if (disposed || sequence !== requestSequence.current) return
        setData(previous => {
          if (previous !== null && previous.range === next.range && next.warming
            && next.totals.sessions === 0 && previous.totals.sessions > 0) {
            return { ...previous, warming: true }
          }
          // A poll that saw no new scan must not re-render the whole page.
          if (previous !== null && previous.range === next.range
            && previous.generatedAt === next.generatedAt && previous.scanned === next.scanned) {
            return previous
          }
          return next
        })
        if (cwd === undefined && next.projects.length > 0) {
          setWorkspaces(previous => {
            const merged = new Map(previous.map(item => [item.cwd, item.label]))
            for (const project of next.projects) merged.set(project.cwd, project.label)
            return [...merged.entries()].slice(0, WORKSPACE_MEMORY).map(([key, label]) => ({ cwd: key, label }))
          })
        }
        setError(null)
        setLoading(false)
        if (next.warming || next.scanned < next.total) {
          // Warming polls back off (1.5s → 3s → 6s → 12s, capped at 15s) so a
          // long scan does not hammer the host six times in the first seconds.
          const delay = Math.min(15000, 1500 * 2 ** attempt)
          timer = window.setTimeout(() => { void poll(false, attempt + 1) }, delay)
        }
      } catch (cause) {
        if (disposed || controller.signal.aborted || sequence !== requestSequence.current) return
        setError(cause instanceof Error ? cause.message : 'overview request failed')
        setLoading(false)
      }
    }

    void poll(force)
    return () => {
      disposed = true
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [range, cwd, generation])

  const refresh = (): void => {
    if (loading || data?.warming) return
    forceNext.current = true
    setGeneration(value => value + 1)
  }
  const retry = (): void => {
    forceNext.current = true
    setGeneration(value => value + 1)
  }

  return {
    data,
    loading,
    error,
    busy: loading || data?.warming === true,
    refresh,
    retry,
    workspaceOptions: workspaces,
  }
}
