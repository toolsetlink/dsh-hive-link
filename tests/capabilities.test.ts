import { describe, expect, it } from 'vitest'
import { CAPABILITY_IDS, inspectCapabilities, probe } from '../src/client/capabilities'

describe('capability probe', () => {
  it('reports the service value when the seam is present', () => {
    const service = { openSession: () => {} }
    const result = probe('uiWorkspace', () => service, null)
    expect(result.value).toBe(service)
    expect(result.source).toBe('service')
    expect(result.degraded).toBe(false)
  })

  it('reports the fallback when the seam is missing or throws', () => {
    const missing = probe('layout', () => undefined, null)
    expect(missing.value).toBeNull()
    expect(missing.source).toBe('fallback')
    expect(missing.degraded).toBe(true)

    const throwing = probe('layout', () => { throw new Error('no service') }, null)
    expect(throwing.degraded).toBe(true)
  })
})

describe('capability inventory', () => {
  it('lists the six optional services a 0.2.x host never exposes', () => {
    const oldHost = {
      get: (name: string): unknown => name === 'slots'
        ? { register: () => {}, inject: () => {} }
        : name === 'locale'
          ? { bind: () => () => '' }
          : undefined,
    }
    const states = inspectCapabilities(oldHost)
    expect(states.map(state => state.id)).toEqual([...CAPABILITY_IDS])
    expect(states.filter(state => state.enabled).map(state => state.id)).toEqual(['slots', 'locale'])
    expect(states.filter(state => !state.enabled).map(state => state.id)).toEqual([
      'sidebarRightTabs',
      'configForms',
      'remote.session',
      'pluginNavigation',
      'uiWorkspace',
      'layout',
    ])
  })

  it('marks every row enabled on a fully featured host', () => {
    const services: Record<string, unknown> = {
      slots: { register: () => {}, inject: () => {} },
      locale: { bind: () => () => '' },
      sidebarRightTabs: { register: () => {} },
      configForms: { whileServed: () => {}, get: () => undefined },
      pluginNavigation: { openBundle: () => {} },
      uiWorkspace: { openSession: () => {} },
      layout: { selectPanel: () => {} },
    }
    const host = {
      get: (name: string): unknown => name === 'remote' ? { session: { page: () => {} } } : services[name],
    }
    const states = inspectCapabilities(host)
    expect(states.every(state => state.enabled)).toBe(true)
    expect(states.every(state => !state.degraded)).toBe(true)
  })
})
