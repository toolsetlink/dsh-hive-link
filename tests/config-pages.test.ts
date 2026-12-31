import { describe, expect, it } from 'vitest'
import { apply } from '../src/client/index'

describe('Hive native configuration pages', () => {
  it('registers the config card on DSH Settings and the Plugins bundle Settings tab', () => {
    const registrations: Array<{ name: string; options: Record<string, unknown>; component: unknown }> = []
    const cleanups: Array<() => void> = []
    const scope = {
      getSnapshot: () => ({ value: { sidebarPanel: true, sidebarIcon: 'mono' } }),
      subscribe: () => () => {},
      set: async () => true,
    }
    const ctx = {
      effect(fn: () => (() => void) | void) {
        const cleanup = fn()
        if (typeof cleanup === 'function') cleanups.push(cleanup)
      },
      inject() {},
      slots: {
        inject(_key: string, callback: () => (() => void) | void) {
          const cleanup = callback()
          return typeof cleanup === 'function' ? cleanup : () => {}
        },
        register(options: Record<string, unknown>, component: unknown) {
          registrations.push({ name: options.name as string, options, component })
          return () => {}
        },
      },
      locale: {
        register: () => () => {},
        bind: () => (key: string) => key,
      },
      get(name: string) {
        if (name !== 'configForms') return undefined
        return {
          whileServed(_namespaces: readonly string[], register: (served: Set<string>) => (() => void) | void) {
            const off = register(new Set(['dsh-hive-link']))
            return () => { if (typeof off === 'function') off() }
          },
          get: () => scope,
        }
      },
    }

    apply(ctx as never)

    const section = registrations.find(entry => entry.name === 'settings.section')
    const bundle = registrations.find(entry => entry.name === 'plugins.bundle.config')
    expect(section?.options.id).toBe('dsh-hive-link')
    expect(bundle?.options.key).toBe('dsh-hive-link')
    expect(bundle?.component).toBe(section?.component)
    const inject = bundle?.options.inject as (() => { scope: unknown; t: (key: string) => string; client: unknown }) | undefined
    expect(inject?.().scope).toBe(scope)
    expect(inject?.().t('config.title')).toBe('config.title')
    // Diagnostics probe the live client; a missing client makes every
    // capability look absent.
    expect(inject?.().client).toBe(ctx)
    for (const cleanup of cleanups.splice(0)) cleanup()
  })
})
