import { describe, expect, it, vi } from 'vitest'
import { createUpdateChecker, type UpdateFetcher } from '../src/client/update'

describe('Hive update checker', () => {
  it('shares one request, compares stable releases and caches the result', async () => {
    let resolve!: (response: Response) => void
    const fetcher = vi.fn<UpdateFetcher>(() => new Promise(resolvePromise => { resolve = resolvePromise }))
    let clock = 10_000
    const checker = createUpdateChecker(fetcher, () => clock)

    const first = checker.check()
    const second = checker.check()
    expect(first).toBe(second)
    expect(checker.getSnapshot()).toEqual({ state: 'checking', latest: null })
    resolve(Response.json({ latest: '9.8.7' }))
    await Promise.all([first, second])
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(checker.getSnapshot()).toEqual({ state: 'available', latest: '9.8.7' })

    await checker.check()
    expect(fetcher).toHaveBeenCalledTimes(1)
    clock += 60 * 60 * 1000
    fetcher.mockResolvedValueOnce(Response.json({ latest: null }))
    await checker.check()
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(checker.getSnapshot()).toEqual({ state: 'current', latest: null })
  })

  it('backs off after a failed registry check and allows a manual retry', async () => {
    const fetcher = vi.fn<UpdateFetcher>()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ latest: '9.8.7' }))
    let clock = 20_000
    const checker = createUpdateChecker(fetcher, () => clock)

    await checker.check()
    expect(checker.getSnapshot()).toEqual({ state: 'unavailable', latest: null })
    clock += 59_000
    await checker.check()
    expect(fetcher).toHaveBeenCalledTimes(1)

    await checker.check(true)
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(checker.getSnapshot()).toEqual({ state: 'available', latest: '9.8.7' })
  })
})
