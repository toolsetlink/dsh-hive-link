import type { Translate } from './model'

export { asRecord, basenameOf, clip, numOf, numOfOr, pad2, textOf } from '../shared/value'
export type { Rec } from '../shared/value'

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * Number grouping follows the UI language: a Chinese page groups with `zh-CN`
 * and an English page with `en-US`, instead of always using en-US. Hosts that
 * know the DSH locale can pin it through `setNumberLocale`.
 */
let numberLocaleOverride: string | null = null

export function setNumberLocale(locale: string | null): void {
  numberLocaleOverride = locale
}

export function numberLocale(): string {
  if (numberLocaleOverride !== null) return numberLocaleOverride
  if (typeof document !== 'undefined') {
    const lang = document.documentElement.lang || document.body?.lang || ''
    if (lang.toLowerCase().startsWith('en')) return 'en-US'
  }
  return 'zh-CN'
}

export function formatInt(value: number, locale = numberLocale()): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(value))
}

export function formatCompact(value: number): string {
  const n = Math.max(0, value)
  if (n < 1000) return String(Math.round(n))
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0)}k`
  if (n < 1_000_000_000) return `${(n / 1_000_000).toFixed(2)}M`
  return `${(n / 1_000_000_000).toFixed(2)}B`
}

/** Localised elapsed time: “3 分 12 秒” in Chinese, “3m 12s” in English. */
export function formatDuration(t: Translate, ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) ms = 0
  const seconds = ms / 1000
  const total = Math.floor(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor(total % 3600 / 60)
  if (hours > 0) return t('duration.hoursMinutes', { h: hours, m: minutes })
  if (minutes > 0) return t('duration.minutesSeconds', { m: minutes, s: total % 60 })
  const s = Number.isInteger(seconds) ? total : seconds.toFixed(1)
  return t('duration.seconds', { s })
}

export function shortHash(value: string): number {
  let h = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function callsignCode(id: string): string {
  const n = shortHash(id) % 1296
  return n.toString(36).toUpperCase().padStart(2, '0')
}

export function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, Math.max(1, max - 1))}…` : value
}

export function readLocal(key: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeLocal(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value)
  } catch {
    /* preference persistence is best-effort */
  }
}
