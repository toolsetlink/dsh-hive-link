import { createElement as h, useSyncExternalStore } from 'react'
import { getSidebarIcon, subscribeSidebarIcon, type HiveSidebarIcon } from '../panelConfig'
import { GardenMark } from './GardenView'

/** Draw one of the three selectable nav glyphs. Used by both live nav and previews. */
export function HiveNavGlyph({ icon, size = 18 }: { icon: HiveSidebarIcon; size?: number }) {
  if (icon === 'honeycomb') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
        <path d="M18 3.1 30.8 10.5v15L18 32.9 5.2 25.5v-15L18 3.1Z" fill="#ffc52c" stroke="#b57a12" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M18 8.5 25.9 13v9.9L18 27.4l-7.9-4.5V13L18 8.5Z" fill="#fff0b3" stroke="#c48b18" strokeWidth="1.25" strokeLinejoin="round" />
        <path d="M18 8.5v-4.1M25.9 22.9l4.3 2.5M10.1 22.9 5.8 25.4" fill="none" stroke="#b57a12" strokeWidth="1.35" strokeLinecap="round" />
        <path d="M18 14.2c2 1.7 2.7 3.7 2.7 5.2a2.7 2.7 0 0 1-5.4 0c0-1.5.7-3.5 2.7-5.2Z" fill="#d99617" />
      </svg>
    )
  }
  if (icon === 'mono') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 4.3 30 11.2v13.6L18 31.7 6 24.8V11.2L18 4.3Z" />
        <path d="M12.4 15.6c1.6-2.2 3.5-2.9 5.6-2.9s4 .7 5.6 2.9" />
        <rect x="12.4" y="15.6" width="11.2" height="8.7" rx="4.35" />
        <path d="M14.7 18.7h6.6M15.1 21.4h5.8M18 15.6v-3.4M8.5 11.7l2.7 1.6M27.5 11.7l-2.7 1.6" />
      </svg>
    )
  }
  return <GardenMark size={size} />
}

/** Reactive glyph for the left sidebar row and its matching Settings nav row. */
export function HiveNavIcon({ size }: { size?: number }) {
  const icon = useSyncExternalStore(subscribeSidebarIcon, getSidebarIcon, getSidebarIcon)
  return h('span', { className: 'hv-panel-mark' }, h(HiveNavGlyph, { icon, size: typeof size === 'number' ? size : 18 }))
}
