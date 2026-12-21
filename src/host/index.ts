import { hiveProjectionDefinition } from './hive'
import { versionRoute } from './version'
import { Config } from './config'
import { createOverviewService, overviewRoute, type OverviewSessionQuery } from './overview'

export const name = 'dsh-hive-link'

export const inject = ['sessionProjections']

export { Config }

interface VersionConnection {
  fetch?: {
    register(route: {
      path: string
      methods: string[]
      requestBody: 'buffered'
      fetch: (request: Request) => Promise<Response>
    }): (() => void) | void
  }
}

interface ProjectionHost {
  inject?(deps: string[], callback: (ctx: {
    get(name: string): unknown
    effect(setup: () => (() => void) | void, label?: string): unknown
  }) => void): unknown
  sessionProjections: {
    register(definition: unknown): unknown
  }
  logger?: {
    error(...args: unknown[]): void
    warn?(...args: unknown[]): void
  }
}

export function apply(ctx: ProjectionHost): void {
  try {
    const registration = ctx.sessionProjections.register(hiveProjectionDefinition)
    if (registration !== null && (typeof registration === 'object' || typeof registration === 'function')) {
      const thenable = registration as { then?: unknown }
      if (typeof thenable.then === 'function') {
        void Promise.resolve(registration).then(undefined, (error: unknown) => {
          ctx.logger?.error?.('dsh-hive-link: failed to register the hive projection', error)
        })
      }
    }
  } catch (error) {
    ctx.logger?.error?.('dsh-hive-link: failed to register the hive projection', error)
  }
  ctx.inject?.(['connection'], scope => {
    const routes = (scope.get('connection') as VersionConnection | undefined)?.fetch
    if (!routes) return
    const fetch = versionRoute()
    scope.effect(() => routes.register({
      path: '/api/dsh-hive-link/version', methods: ['POST'], requestBody: 'buffered', fetch,
    }), 'dsh-hive-link: version route')
  })
  ctx.inject?.(['connection', 'sessionQuery'], scope => {
    const routes = (scope.get('connection') as VersionConnection | undefined)?.fetch
    const query = scope.get('sessionQuery') as OverviewSessionQuery | undefined
    if (!routes || query === undefined || typeof query.listSessions !== 'function' || typeof query.readSession !== 'function') return
    const overview = createOverviewService(query)
    scope.effect(() => routes.register({
      path: '/api/dsh-hive-link/overview',
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: overviewRoute(overview),
    }), 'dsh-hive-link: overview route')
  })
}
