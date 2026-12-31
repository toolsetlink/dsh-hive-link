import { useEffect, type RefObject } from 'react'

/** Escape closes the topmost layer: help, report, member, immersion, then replay. */
export function useGardenEscape({ rootRef, reportOpen, immersed, selectedId, clock, onCloseReport, onClearSelection, onToggleImmersion, onExitReplay }: {
  rootRef: RefObject<HTMLElement | null>
  reportOpen: boolean
  immersed: boolean
  selectedId: string | null
  clock: unknown
  onCloseReport: () => void
  onClearSelection: () => void
  onToggleImmersion: () => void
  onExitReplay: () => void
}): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const root = rootRef.current
      if (event.key !== 'Escape' || !root) return
      if (!reportOpen && (root.closest('[inert]') || !immersed && !root.contains(document.activeElement))) return
      if (reportOpen) {
        if (!document.querySelector('.hv-help-layer')) onCloseReport()
        return
      }
      if (selectedId !== null) {
        onClearSelection()
        return
      }
      if (immersed) {
        onToggleImmersion()
        return
      }
      if (clock) onExitReplay()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [rootRef, reportOpen, immersed, selectedId, clock, onCloseReport, onClearSelection, onToggleImmersion, onExitReplay])
}
