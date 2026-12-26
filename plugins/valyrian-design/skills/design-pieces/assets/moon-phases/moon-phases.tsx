'use client';
import { useEffect, useRef, type CSSProperties } from 'react'
// @ts-ignore plain ES module, no type file needed
import { mount } from './moon-phases.js'

export interface MoonPhasesItem {
  id: string
  label: string
  /** Give every item an href to get links in a nav. Leave it out to get a tablist. */
  href?: string
  /** id of the tab panel this item shows. */
  panel?: string
}
export interface MoonPhasesProps {
  /** Three to seven work best, nine at most. */
  items?: MoonPhasesItem[]
  /** Force the 64px bar on or off. By default it is used below 120px of height. */
  compact?: boolean
  /** Section shown: id or index. Changing it moves the piece. */
  selected?: string | number
  /** Accessible name of the navigation. */
  label?: string
  /** Image used when WebGL is missing. */
  fallback?: string
  onChange?: (id: string, index: number) => void
  className?: string
  style?: CSSProperties
}

/** Items are read once, on mount. For a bottom bar give the wrapper a height of 64. */
export function MoonPhases({ onChange, className, style, ...options }: MoonPhasesProps) {
  const host = useRef<HTMLDivElement>(null)
  const piece = useRef<{ select(i: string | number): void; readonly selected: string; destroy(): void } | null>(null)
  const changed = useRef(onChange)
  changed.current = onChange
  useEffect(() => {
    const el = host.current!
    piece.current = mount(el, Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined)))
    const hear = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; index: number }>).detail
      changed.current?.(d.id, d.index)
    }
    el.addEventListener('moon-phases:change', hear)
    return () => { el.removeEventListener('moon-phases:change', hear); piece.current?.destroy(); piece.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const { selected, items } = options
  useEffect(() => {
    const p = piece.current
    if (!p || selected == null) return
    const id = typeof selected === 'number' ? items?.[selected]?.id : selected
    if (id !== undefined && id !== p.selected) p.select(selected)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected])
  return <div ref={host} className={className} style={{ position: 'relative', height: '100%', ...style }} />
}
export default MoonPhases
