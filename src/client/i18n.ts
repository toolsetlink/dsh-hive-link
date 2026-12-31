import type { Translate } from './model'
import zh from './dict/zh.json'
import en from './dict/en.json'

export const NS = 'dsh-hive-link'

// The UI dictionaries live in src/client/dict/{zh,en}.json so copy changes are
// plain JSON edits; the bundler inlines them, so there is no runtime fetch. They
// stay out of `locale/` because DSH reads every file there as a language
// resource and requires a language id as the filename.
export const DICT_ZH: Record<string, string> = zh

export const DICT_EN: Record<string, string> = en

export const DICTS: Record<string, Record<string, string>> = { zh: DICT_ZH, en: DICT_EN }

/** Pick the singular or plural variant of a count entry. */
export function plural(t: Translate, key: string, n: number, params: Record<string, string | number> = {}): string {
  return t(`${key}.${n === 1 ? 'one' : 'other'}`, { n, count: n, ...params })
}

/**
 * Brand eyebrow for full-page surfaces. It stays upper-case Latin in every
 * locale, so it is a constant rather than a dictionary entry.
 */
export const EYEBROW = {
  overview: 'HIVE LINK / COLONY OVERVIEW',
  harvest: 'HIVE LINK / HARVEST',
} as const
