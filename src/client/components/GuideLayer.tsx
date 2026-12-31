import { createElement as h, useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Translate } from '../model'
import {
  GUIDE_STEPS,
  claimGuideInPage,
  guideSeen,
  guideVariant,
  markGuide,
  type GuideEnd,
  type GuideVariant,
} from '../guide'

interface Box {
  top: number
  left: number
  width: number
  height: number
}

const DOTS = ['dot-1', 'dot-2', 'dot-3'] as const

const STEPS = [
  { title: 'guide.step1.title', body: 'guide.step1.body', anchors: ['guide.member'] },
  { title: 'guide.step2.title', body: 'guide.step2.body', anchors: ['guide.hive', 'guide.flower', 'guide.post'] },
  { title: 'guide.step3.title', body: 'guide.step3.body', anchors: ['guide.replay', 'guide.hive', 'guide.report'] },
] as const

function boxOf(node: Element): Box {
  const rect = node.getBoundingClientRect()
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
}

function sameBox(a: Box, b: Box): boolean {
  return Math.abs(a.top - b.top) < 2 && Math.abs(a.left - b.left) < 2 &&
    Math.abs(a.width - b.width) < 2 && Math.abs(a.height - b.height) < 2
}

function unionBox(nodes: Element[]): Box | null {
  let top = Infinity
  let left = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const node of nodes) {
    const box = boxOf(node)
    if (box.width === 0 && box.height === 0) continue
    top = Math.min(top, box.top)
    left = Math.min(left, box.left)
    right = Math.max(right, box.left + box.width)
    bottom = Math.max(bottom, box.top + box.height)
  }
  if (!Number.isFinite(top) || !Number.isFinite(left)) return null
  return { top, left, width: right - left, height: bottom - top }
}

interface Anchor {
  key: string
  node: HTMLElement
}

/** Resolve the visible anchors of one step; the list fallback uses the same names. */
function anchorsOf(step: number): Anchor[] {
  if (typeof document === 'undefined') return []
  const found: Anchor[] = []
  for (const anchor of STEPS[step - 1]?.anchors ?? []) {
    for (const node of Array.from(document.querySelectorAll<HTMLElement>(`[data-guide-anchor="${anchor}"]`))) {
      if (node.offsetParent === null || found.some(entry => entry.node === node)) continue
      found.push({ key: `${anchor}-${found.length}`, node })
    }
  }
  return found
}

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

function coarsePointer(): boolean {
  try {
    return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
  } catch {
    return false
  }
}

export interface GuideLayerProps {
  t: Translate
  variant: GuideVariant
  /** Kept mounted while hidden so the current step survives immersion/help. */
  hidden: boolean
  /** Changing this restarts at step 1 (new session or a replay from Help). */
  resetKey: string
  onFinish: (state: GuideEnd) => void
}

/**
 * Three-step first-run tour. The scrim never blocks the scene: only the card
 * takes pointer events, the ring follows the current anchors and the card traps
 * Tab, so the camera stays draggable throughout.
 */
export function GuideLayer({ t, variant, hidden, resetKey, onFinish }: GuideLayerProps) {
  const [step, setStep] = useState(1)
  const [ring, setRing] = useState<Box | null>(null)
  const [spots, setSpots] = useState<{ key: string; box: Box }[]>([])
  const [short, setShort] = useState(false)
  const [coarse, setCoarse] = useState(false)
  const [reduced, setReduced] = useState(false)
  const card = useRef<HTMLElement | null>(null)
  const primary = useRef<HTMLButtonElement | null>(null)
  const lastRing = useRef<Box | null>(null)

  useEffect(() => { setStep(1) }, [resetKey])

  useEffect(() => {
    setCoarse(coarsePointer())
    setReduced(prefersReducedMotion())
  }, [hidden])

  useEffect(() => {
    if (hidden) return
    const measure = (): void => {
      const anchors = anchorsOf(step)
      const nodes = anchors.map(anchor => anchor.node)
      const next = unionBox(nodes)
      setRing(previous => {
        if (previous !== null && next !== null && sameBox(previous, next)) return previous
        if (previous === null && next === null) return previous
        lastRing.current = next
        return next
      })
      setSpots(previous => {
        const nextSpots = anchors.map(anchor => ({ key: anchor.key, box: boxOf(anchor.node) }))
        if (previous.length === nextSpots.length &&
          previous.every((spot, index) => spot.key === nextSpots[index]?.key && sameBox(spot.box, nextSpots[index]?.box as Box))) return previous
        return nextSpots
      })
      setShort(typeof window !== 'undefined' && window.innerHeight < 520)
    }
    measure()
    const timer = window.setInterval(measure, 200)
    window.addEventListener('resize', measure)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('resize', measure)
    }
  }, [hidden, step])

  useEffect(() => {
    if (!hidden) window.setTimeout(() => primary.current?.focus(), 0)
  }, [hidden, step])

  const finish = useCallback((state: GuideEnd): void => { onFinish(state) }, [onFinish])
  const next = useCallback((): void => {
    if (step < GUIDE_STEPS) setStep(step + 1)
    else finish('done')
  }, [step, finish])

  useEffect(() => {
    if (hidden) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        finish('skipped')
        return
      }
      if (event.key !== 'Tab') return
      const root = card.current
      if (root === null) return
      const nodes = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled])')).filter(node => node.offsetParent !== null)
      if (nodes.length === 0) return
      const first = nodes[0] as HTMLElement
      const last = nodes[nodes.length - 1] as HTMLElement
      const active = document.activeElement
      const inside = active !== null && root.contains(active)
      if (event.shiftKey) {
        if (active === first || !inside) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !inside) {
        event.preventDefault()
        first.focus()
      }
    }
    const onClick = (event: MouseEvent): void => {
      const spec = STEPS[step - 1]
      if (spec === undefined) return
      const target = event.target instanceof Element ? event.target.closest('[data-guide-anchor]') : null
      const anchor = target?.getAttribute('data-guide-anchor') ?? ''
      if ((spec.anchors as readonly string[]).includes(anchor)) next()
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('click', onClick, true)
    }
  }, [hidden, step, finish, next])

  if (hidden) return null

  const stepSpec = STEPS[step - 1] as (typeof STEPS)[number]
  const viewport = typeof window === 'undefined' ? 800 : window.innerHeight
  const cardStyle: CSSProperties = {}
  if (short) cardStyle.bottom = 12
  else if (coarse && ring !== null && ring.top + ring.height / 2 < viewport / 2) cardStyle.bottom = 16
  else if (coarse && ring !== null) cardStyle.top = 72
  else cardStyle.bottom = 24

  return (
    <div className={`hv-guide${reduced ? ' is-reduced' : ''}${coarse ? ' is-coarse' : ''}`}>
      <div className="hv-guide-scrim" aria-hidden="true" />
      {ring === null ? null : (
        <div className="hv-guide-ring" aria-hidden="true"
          style={{ top: ring.top - 8, left: ring.left - 8, width: ring.width + 16, height: ring.height + 16 }} />
      )}
      {step > 1 ? spots.map((spot, index) => (
        <span key={spot.key} className="hv-guide-tag" aria-hidden="true"
          style={{ top: spot.box.top - 10, left: spot.box.left - 10 }}>{index + 1}</span>
      )) : null}
      <section
        ref={card}
        className="hv-guide-card"
        style={cardStyle}
        role="dialog"
        aria-modal="false"
        aria-labelledby="hv-guide-title"
      >
        {variant === 'upgrade' && step === 1 ? <p className="hv-guide-upgrade">{t('guide.upgrade.note')}</p> : null}
        <p className="hv-guide-progress">{t('guide.progress', { n: step })}</p>
        <h2 id="hv-guide-title" className="hv-guide-title">{t(stepSpec.title)}</h2>
        <p className="hv-guide-body">{t(stepSpec.body)}</p>
        <div className="hv-guide-dots" aria-hidden="true">
          {DOTS.map((key, index) => (
            <i key={key} className={index < step ? 'is-on' : ''} />
          ))}
        </div>
        <div className="hv-guide-actions">
          <button type="button" className="hv-guide-link" onClick={() => finish('skipped')}>{t('guide.skip')}</button>
          <span className="hv-guide-spacer" />
          {step > 1 ? (
            <button type="button" className="hv-guide-secondary" onClick={() => setStep(step - 1)}>{t('guide.back')}</button>
          ) : null}
          <button ref={primary} type="button" className="hv-guide-primary" onClick={next}>
            {step < GUIDE_STEPS ? t('guide.next') : t('guide.start')}
          </button>
        </div>
        <p className="hv-settings-sr" role="status" aria-live="polite">
          {t('guide.progress', { n: step })}: {t(stepSpec.title)}. {t(stepSpec.body)}
        </p>
      </section>
    </div>
  )
}

export interface GardenGuideProps {
  t: Translate
  sessionId: string
  /** The scene has something to point at (members or events). */
  hasContent: boolean
  replaying: boolean
  immersed: boolean
  /** Report or help is open: the guide steps aside without losing its place. */
  blocked: boolean
  /** Increment to replay the tour from Help. */
  run: number
}

/**
 * Owns the trigger rules: content, not replaying, not seen, one guide per page,
 * 800 ms after mount. Empty sessions keep the empty state instead.
 */
export function GardenGuide({ t, sessionId, hasContent, replaying, immersed, blocked, run }: GardenGuideProps) {
  const [visible, setVisible] = useState(false)
  const [settled, setSettled] = useState(false)
  const [force, setForce] = useState(0)
  const [variant] = useState<GuideVariant>(() => guideVariant())

  useEffect(() => {
    if (run === 0) return
    setForce(run)
    setSettled(false)
    setVisible(true)
  }, [run])

  useEffect(() => {
    if (settled || run > 0 || !hasContent || replaying) return
    if (guideSeen()) return
    const timer = window.setTimeout(() => {
      if (claimGuideInPage()) setVisible(true)
    }, 800)
    return () => window.clearTimeout(timer)
  }, [settled, run, hasContent, replaying])

  const finish = useCallback((state: GuideEnd): void => {
    // Replaying from Help never rewrites the persisted "seen" state.
    if (force === 0) markGuide(state)
    setVisible(false)
    setSettled(true)
    setForce(0)
  }, [force])

  if (!visible) return null
  return (
    <GuideLayer
      t={t}
      variant={variant}
      hidden={immersed || blocked || replaying}
      resetKey={`${run}:${sessionId}`}
      onFinish={finish}
    />
  )
}
