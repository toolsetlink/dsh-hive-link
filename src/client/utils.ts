import type { Translate } from './model'

export type Rec = Record<string, unknown>

export function asRecord(value: unknown): Rec | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Rec : null
}

export function numOf(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

export function textOf(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function formatInt(value: number, locale = 'en-US'): string {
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
