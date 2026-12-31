import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { MutableRefObject } from 'react'

/**
 * Immersion state for the full garden: full-viewport surface, `inert` on the
 * surrounding app shell, a Tab loop, and scroll reset on session/immersion
 * changes. The settings portal keeps focus while it is open.
 */
export function useImmersion({ rootRef, sessionId, replaying, reportOpen }: {
  rootRef: MutableRefObject<HTMLDivElement | null>
  sessionId: string
  replaying: boolean
  reportOpen: boolean
}) {
  const [immersed, setImmersed] = useState(false)
  const expandButton = useRef<HTMLButtonElement>(null)
  function toggle() {
    setImmersed(!immersed)
    if (immersed) requestAnimationFrame(() => expandButton.current?.focus())
  }

  useEffect(() => {
    if (!immersed || reportOpen) return
    const root = rootRef.current
    if (root === null) return
    const changed: HTMLElement[] = []
    for (const child of Array.from(document.body.children)) {
      if (!(child instanceof HTMLElement) || child === root) continue
      if (!child.inert) {
        child.inert = true
        changed.push(child)
      }
    }
    const focusable = (): HTMLElement[] => Array.from(root.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )).filter(node => node.offsetParent !== null)
    const onTab = (event: KeyboardEvent): void => {
      if (event.key !== 'Tab') return
      // The settings portal (and its Star dialog) owns focus while it is open.
      // This page is inert behind it, so trapping Tab here would swallow keys.
      if (document.querySelector('.hv-settings-layer')) return
      const nodes = focusable()
      if (nodes.length === 0) {
        event.preventDefault()
        return
      }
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
    window.addEventListener('keydown', onTab)
    root.focus({ preventScroll: true })
    return () => {
      window.removeEventListener('keydown', onTab)
      for (const element of changed) element.inert = false
    }
  }, [immersed, reportOpen])

  useLayoutEffect(() => {
    const root = rootRef.current
    if (root === null) return
    root.scrollTop = 0
    const scroller = root.closest('[data-conversation-scroll]')
    if (scroller !== null) scroller.scrollTop = 0
  }, [sessionId, immersed, replaying])

  return { immersed, toggle, expandButton }
}
