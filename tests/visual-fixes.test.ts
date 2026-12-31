import { readFileSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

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
  })

  it('leaves a safe gutter around the garden page', () => {
    const root = ruleOf('.hv-root.hv-full:not(.hv-sidebar):not(.hv-immersed)')
    expect(root).toContain('box-sizing: border-box')
    expect(root).toContain('padding: var(--hv-space-page) var(--btn-pad-m)')
    expect(root).toContain('--hv-space-page: var(--btn-pad-s)')
  })

  it('keeps the harvest bars and fold-out honest', () => {
    expect(ruleOf('.hv-report-l1-bar')).toContain('margin: 8px -16px 0 0')
    expect(ruleOf('.hv-report-l1-bar')).toContain('width: auto')
    const more = ruleOf('.hv-report-more dl')
    expect(more).toContain('repeat(2, minmax(0, 1fr))')
    expect(more).toContain('max-width: 520px')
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
