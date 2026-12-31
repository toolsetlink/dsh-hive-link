import { describe, expect, it, vi } from 'vitest'
import { apply } from '../src/host'
import type { OverviewSessionQuery } from '../src/host/overview'

interface RegisteredRoute {
  path: string
  methods: string[]
}

interface Scope {
  get(name: string): unknown
  effect(setup: () => (() => void) | void, label?: string): unknown
}

/** Minimal host context: records routes, keeps effects alive and collects errors. */
function hostContext(options: { connection?: boolean; sessionQuery?: boolean; registerThrows?: boolean } = {}) {
  const routes: RegisteredRoute[] = []
  const errors: unknown[][] = []
  const connection = options.connection === false
    ? undefined
    : { fetch: { register: (route: RegisteredRoute) => { routes.push(route); return () => {} } } }
  const query: OverviewSessionQuery | undefined = options.sessionQuery === false
    ? undefined
    : {
        listSessions: async () => [],
        readSession: async () => ({ records: [] }),
      } as unknown as OverviewSessionQuery
  const ctx = {
    sessionProjections: {
      register: () => {
        if (options.registerThrows === true) throw new Error('registry offline')
        return {}
      },
    },
    logger: { error: (...args: unknown[]) => errors.push(args) },
    inject: (_deps: string[], callback: (scope: Scope) => void) => {
      callback({
        get: (name: string) => {
          if (name === 'connection') return connection
          if (name === 'sessionQuery') return query
          return undefined
        },
        effect: (setup: () => (() => void) | void) => setup(),
      })
    },
  }
  return { ctx, routes, errors }
}

describe('host apply degradation', () => {
  it('registers both routes when every optional service is present', () => {
    const { ctx, routes, errors } = hostContext()
    apply(ctx)
    expect(errors).toEqual([])
    expect(routes.map(route => route.path)).toEqual([
      '/api/dsh-hive-link/version',
      '/api/dsh-hive-link/overview',
    ])
    expect(routes.every(route => route.methods.length === 1 && route.methods[0] === 'POST')).toBe(true)
  })

  it('keeps the plugin alive when the projection registry throws', () => {
    const { ctx, routes, errors } = hostContext({ registerThrows: true })
    apply(ctx)
    expect(errors).toHaveLength(1)
    expect(String(errors[0][0])).toContain('failed to register the hive projection')
    expect(routes.map(route => route.path)).toEqual([
      '/api/dsh-hive-link/version',
      '/api/dsh-hive-link/overview',
    ])
  })

  it('skips every route when the connection service is missing', () => {
    const { ctx, routes, errors } = hostContext({ connection: false })
    apply(ctx)
    expect(routes).toEqual([])
    expect(errors).toEqual([])
  })

  it('skips only the overview route when sessionQuery is missing', () => {
    const { ctx, routes } = hostContext({ sessionQuery: false })
    apply(ctx)
    expect(routes.map(route => route.path)).toEqual(['/api/dsh-hive-link/version'])
  })

  it('skips the overview route when sessionQuery lacks the read methods', () => {
    const routes: RegisteredRoute[] = []
    const ctx = {
      sessionProjections: { register: () => ({}) },
      logger: { error: vi.fn() },
      inject: (_deps: string[], callback: (scope: Scope) => void) => {
        callback({
          get: (name: string) => name === 'connection'
            ? { fetch: { register: (route: RegisteredRoute) => { routes.push(route) } } }
            : { listSessions: async () => [] },
          effect: (setup: () => (() => void) | void) => setup(),
        })
      },
    }
    apply(ctx)
    expect(routes.map(route => route.path)).toEqual(['/api/dsh-hive-link/version'])
  })
})
