import { readFileSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ReportOverlay } from '../src/client/components/ReportOverlay'
import { DICT_ZH } from '../src/client/i18n'
import type { SwarmSnapshot } from '../src/client/model'

/**
 * Guards the 0.7.1 visual fixes. These are CSS-level facts that markup tests
 * cannot see: the overview row span, the scaled task-cell content, the
 * borderless replay button, and the removal of the help menu/guide.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const css = readFileSync(resolve(root, 'src/client/styles.css'), 'utf8')

function ruleOf(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = css.match(new RegExp(`${escaped}\\s*\\{[^}]*\\}`))
  return match?.[0] ?? ''
}

const t = (key: string, params: Record<string, string | number> = {}): string =>
  (DICT_ZH[key] ?? key).replace(/\{(\w+)\}/g, (m, n: string) => n in params ? String(params[n]) : m)

function reportSnapshot(overrides: Partial<SwarmSnapshot> = {}): SwarmSnapshot {
  return {
    phase: 'idle', firstAt: 1000, lastAt: 2000, peakAgents: 0, bestCombo: 0,
    totals: { inTokens: 0, outTokens: 0, toolCalls: 0, toolErrors: 0, writeOps: 0, compactions: 0 },
    agents: [], tasks: [{ id: 't1', subject: 'Pending', status: 'pending' }], broadcasts: [],
    ...overrides,
  } as unknown as SwarmSnapshot
}

describe('0.7.1 visual fixes', () => {
  it('lets the KPI row span the overview grid and drops the negative label margin', () => {
    expect(ruleOf('.hv-ov-kpis')).toContain('grid-column: 1 / -1')
    expect(ruleOf('.hv-ov-trend-foot')).not.toContain('margin-top: -5px')
    expect(ruleOf('.hv-ov-trend-axis')).toContain('justify-content: space-between')
    expect(css).not.toContain('.hv-ov-trend-label')
  })

  it('scales task-cell content with the hex instead of spilling out', () => {
    const inner = ruleOf('.hv-cell-inner')
    expect(inner).toContain('overflow: hidden')
    expect(inner).toContain('clip-path: var(--hv-cell-clip)')
    expect(inner).toContain('inset: 7% 9%')
    expect(ruleOf('.hv-cell-subject')).toContain('clamp(')
    expect(css).toContain('@container hv (max-width: 519px)')
    expect(css).toContain('@container hv (max-width: 341px)')
    expect(css).toContain('@container hv (min-width: 420px)')
    expect(css).toContain('-webkit-line-clamp: 3')
  })

  it('leaves a safe gutter around the garden page', () => {
    const root = ruleOf('.hv-root.hv-full:not(.hv-sidebar):not(.hv-immersed)')
    expect(root).toContain('box-sizing: border-box')
    expect(root).toContain('padding: var(--hv-space-page) var(--btn-pad-m)')
    expect(root).toContain('--hv-space-page: var(--btn-pad-s)')
    expect(root).toContain('--hv-scrollbar-comp: 5px')
    expect(root).toContain('padding-right: calc(var(--btn-pad-m) + var(--hv-scrollbar-comp))')
  })

  it('drops zero secondary metrics and falls back to one placeholder line', () => {
    const withWorker = reportSnapshot({
      agents: [{ id: 'main', displayName: 'Queen', tokensOut: 120, toolCalls: 2, messages: [] }] as never,
    })
    const html = renderToStaticMarkup(h(ReportOverlay, { snapshot: withWorker, t, onClose: () => {} }))
    expect(html).toContain('蜂群成员')
    expect(html).not.toContain('最高连击')
    expect(html).toContain('这轮没有更多数据')
    const empty = renderToStaticMarkup(h(ReportOverlay, { snapshot: reportSnapshot(), t, onClose: () => {} }))
    expect(empty).toContain('这轮还没有可统计的次要数据')
    expect(empty).toContain('这轮没有更多数据')
  })

  it('keeps the harvest bars and fold-out honest', () => {
    expect(ruleOf('.hv-report-l1-bar')).toContain('margin: 8px -16px 0 0')
    expect(ruleOf('.hv-report-l1-bar')).toContain('width: auto')
    const more = ruleOf('.hv-report-more dl')
    expect(more).toContain('repeat(2, minmax(0, 1fr))')
    expect(more).not.toContain('max-width: 520px')
    expect(css).toContain('@container (min-width: 760px)')
    expect(css).toContain('repeat(4, minmax(0, 1fr))')
    expect(ruleOf('.hv-report')).toContain('container-type: inline-size')
  })

  it('keeps the replay button borderless like its neighbours', () => {
    const replay = ruleOf('.hv-pillbtn.is-replay')
    expect(replay).not.toContain('border')
    expect(replay).toContain('var(--btn-ghost-text)')
  })

  it('has no header help menu or onboarding guide left', () => {
    expect(existsSync(resolve(root, 'src/client/components/GardenHelp.tsx'))).toBe(false)
    expect(existsSync(resolve(root, 'src/client/components/GuideLayer.tsx'))).toBe(false)
    expect(css).not.toMatch(/\.hv-guide\b/)
    expect(css).not.toMatch(/\.hv-help-/)
    expect(css).toContain('.hv-cfg-segment')
    expect(css).toContain('.hv-cfg-fold')
  })
})
