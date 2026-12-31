import { Fragment, createElement as h, type ReactNode } from 'react'
import type { Translate } from '../../model'

export type GlyphName = 'hives' | 'workers' | 'honey' | 'tools' | 'files' | 'refresh'

export function Glyph({ name }: { name: GlyphName }) {
  const paths: Record<GlyphName, ReactNode> = {
    hives: <><path d="M12 3 4.5 7.2v8.6L12 20l7.5-4.2V7.2L12 3Z"/><path d="M12 9.2 8.8 11v3.8l3.2 1.8 3.2-1.8V11L12 9.2Z"/></>,
    workers: <><path d="M5 10c1.7-2.6 4-3.5 6.4-3.5V4.6M19 10c-1.7-2.6-4-3.5-6.4-3.5"/><rect x="8" y="9" width="8" height="9" rx="4"/><path d="M9.3 12.2h5.4M9.5 15.3h5M12 9V7.2M5.5 15.5 3 16.8M18.5 15.5l2.5 1.3"/></>,
    honey: <><path d="M8 4h8M9 4v2.2M15 4v2.2"/><path d="M7.5 8.6c0-1.2 1-2.2 2.2-2.2h4.6c1.2 0 2.2 1 2.2 2.2V18c0 1.2-1 2.2-2.2 2.2H9.7c-1.2 0-2.2-1-2.2-2.2V8.6Z"/><path d="M8.2 12.5c2.5-1 5.1-1 7.6 0M8.2 16.5c2.5-1 5.1-1 7.6 0"/></>,
    tools: <><path d="M14.5 5.2a4 4 0 0 0-5.1 5.1L4 15.7 6.3 18l5.4-5.4a4 4 0 0 0 5.1-5.1l-2.4 1.4-2-2 2.1-1.7Z"/><path d="m13.8 13.8 5.7 5.7"/></>,
    files: <><circle cx="12" cy="12" r="2.1"/><path d="M12 4.2c1.9 1 2 3.1 2.1 4.5M19.3 8.6c-.3 2.3-2 3.2-3.4 3.5M19.2 15.5c-2 1.2-3.8.4-4.9-.8M12 19.8c-1.9-1-2-3.1-2.1-4.5M4.7 15.4c.3-2.3 2-3.2 3.4-3.5M4.8 8.5c2-1.2 3.8-.4 4.9.8"/></>,
    refresh: <><path d="M19 8.5A7.6 7.6 0 0 0 5.4 7M5 4.5V8h3.5M5 15.5A7.6 7.6 0 0 0 18.6 17M19 19.5V16h-3.5"/></>,
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
  )
}

export function CardHead({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) {
  return (
    <header className="hv-ov-cardhead">
      <div>
        <h2>{title}</h2>
        <p>{sub}</p>
      </div>
      {children}
    </header>
  )
}

/** `前 8 / 共 236` style caption; hidden when the payload has no totals. */
export function TopCaption({ shown, total, t }: { shown: number; total: number | undefined; t: Translate }) {
  if (total === undefined) return null
  return (
    <span className="hv-ov-topcap">
      {total > shown ? t('overview.topN', { shown, total }) : t('overview.topTotal', { total })}
    </span>
  )
}

/**
 * 「查看全部」toggle. It only appears when the payload carries more rows than the
 * card shows by default; when the host capped the ranking it says so instead of
 * pretending the list is complete.
 */
export function TopMore({ expanded, shown, loaded, total, t, onToggle, visible }: {
  expanded: boolean
  shown: number
  loaded: number
  total: number | undefined
  t: Translate
  onToggle: () => void
  visible: boolean
}) {
  if (!visible) return null
  const capped = total !== undefined && total > loaded
  const label = expanded
    ? t('overview.topN.less')
    : capped ? t('overview.topN.moreCapped', { shown: loaded, total }) : t('overview.topN.more', { count: shown })
  return (
    <button type="button" className="hv-ov-more" aria-expanded={expanded} onClick={onToggle}>{label}</button>
  )
}
