import { createElement as h, useEffect, useRef, useState } from 'react'

export function AnimatedNumber({ value, format, className, immediate }: { immediate?: boolean; value: number; format: (n: number) => string; className?: string }) {
  const [display, setDisplay] = useState(value)
  const current = useRef(value)
  useEffect(() => {
    const from = current.current
    if (from === value) return
    const reduced = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced || immediate) {
      current.current = value
      setDisplay(value)
      return
    }
    const started = performance.now()
    const duration = 460
    let raf = 0
    const step = (now: number): void => {
      const k = Math.min(1, (now - started) / duration)
      const eased = 1 - Math.pow(1 - k, 3)
      const next = from + (value - from) * eased
      current.current = next
      setDisplay(next)
      if (k < 1) raf = requestAnimationFrame(step)
      else current.current = value
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, immediate])
  return <span className={className}>{format(immediate ? value : display)}</span>
}
