/**
 * Single entry point for the plugin's private HTTP routes.
 *
 * Requests stay relative on purpose. DSH serves the web app at the site root and
 * injects `<base href="./">` into the page, so `api/...` resolves to the same
 * absolute path the host registers. Writing `/api/...` would break deployments
 * behind a reverse proxy on a sub-path, so the assumption is asserted here
 * instead of being repeated at each call site.
 */
export const API_PREFIX = 'api/dsh-hive-link'

let warned = false

/** True when the document base still resolves the relative prefix to the route root. */
export function apiBaseAligned(baseURI: string): boolean {
  try {
    return new URL(API_PREFIX, baseURI).pathname === `/${API_PREFIX}`
  } catch {
    return false
  }
}

/**
 * Check the base-injection contract once and warn when it no longer holds
 * (custom sub-path deployment or a host that stopped injecting the base tag).
 */
export function checkApiBase(baseURI?: string): boolean {
  const base = baseURI ?? (typeof document === 'undefined' ? undefined : document.baseURI)
  if (base === undefined || base === '') return true
  const aligned = apiBaseAligned(base)
  if (!aligned && !warned) {
    warned = true
    console.warn('dsh-hive-link: document base is not the page root, relative API paths may miss the host route', base)
  }
  return aligned
}

export function apiUrl(path: string): string {
  checkApiBase()
  return `${API_PREFIX}/${path.replace(/^\/+/, '')}`
}
