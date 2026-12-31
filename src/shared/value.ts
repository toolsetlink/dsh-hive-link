/**
 * Value guards shared by the host, shared and client layers. They used to be
 * copy-pasted per layer, and `numOf` returned 0 in the client but undefined in
 * the shared fold, so the two meanings now live under separate names.
 */

export type Rec = Record<string, unknown>

export function asRecord(value: unknown): Rec | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Rec : null
}

/** Trimmed non-empty string, or undefined. */
export function textOf(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined
}

/**
 * Keys that can reach the prototype chain. Session events carry external names
 * (tool names, file paths, call ids), so they are never used as object keys
 * without this guard: `target['__proto__'] = value` rewrites the prototype and
 * `constructor`/`prototype` open a second route to it.
 */
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export function isSafeKey(key: string): boolean {
  return !UNSAFE_KEYS.has(key)
}

/** Own-property read that never walks into the prototype chain. */
export function ownOf(value: unknown, key: string): unknown {
  const rec = asRecord(value)
  return rec !== null && isSafeKey(key) && Object.hasOwn(rec, key) ? rec[key] : undefined
}

/** Non-negative finite number, or undefined when the value cannot be trusted. */
export function numOf(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

/** Non-negative finite number, falling back when the value cannot be trusted. */
export function numOfOr(value: unknown, fallback = 0): number {
  return numOf(value) ?? fallback
}

/**
 * The single entry point for numeric settings: a missing, non-numeric,
 * negative or non-finite value falls back to the caller's default, while a
 * positive but out-of-range value is clamped into `[min, max]`.
 */
export function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return fallback
  return Math.min(max, Math.max(min, value))
}

/** Collapse whitespace and cap the length with an ellipsis. */
export function clip(value: string, max: number): string {
  const flat = value.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

/** Last path segment, tolerant of Windows separators and trailing slashes. */
export function basenameOf(value: string): string {
  const flat = value.replace(/\\/g, '/').replace(/\/+$/, '')
  const name = flat.slice(flat.lastIndexOf('/') + 1)
  return name === '' ? flat || value : name
}

export function pad2(value: number): string {
  return String(value).padStart(2, '0')
}
