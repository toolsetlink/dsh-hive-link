import { describe, expect, it } from 'vitest'
import { API_PREFIX, apiBaseAligned, apiUrl } from '../src/client/api'

describe('client API paths', () => {
  it('keeps the relative prefix the host registers', () => {
    expect(apiUrl('overview')).toBe('api/dsh-hive-link/overview')
    expect(apiUrl('/version')).toBe('api/dsh-hive-link/version')
    expect(API_PREFIX.startsWith('/')).toBe(false)
  })

  it('accepts a page-root base and rejects a page-relative one', () => {
    expect(apiBaseAligned('http://localhost:3000/')).toBe(true)
    expect(apiBaseAligned('http://localhost:3000/index.html')).toBe(true)
    expect(apiBaseAligned('http://localhost:3000/session/abc')).toBe(false)
    expect(apiBaseAligned('not a url')).toBe(false)
  })
})
