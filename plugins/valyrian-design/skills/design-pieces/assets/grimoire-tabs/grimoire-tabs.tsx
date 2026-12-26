'use client';
import { useEffect, useRef, type CSSProperties } from 'react'
// @ts-ignore plain ES module, no type file needed
import { mount } from './grimoire-tabs.js'

export interface GrimoireTabsItem {
  id: string
  /** Word under the ribbon. Keep it short. */
  label: string
  /** Heading on the page. */
  title?: string
  /** Trusted HTML for the right-hand page. */
  html?: string
  /** Or a ready DOM element, used instead of html. */
  element?: HTMLElement
  /** Inks the left-hand page. Size is in CSS pixels. */
  draw?: (ctx: CanvasRenderingContext2D, width: number, height: number) => void
  /** Ribbon colour. */
  ribbon?: string
}
export interface GrimoireTabsProps {
  /** Three to six work best. */
  items?: GrimoireTabsItem[]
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

/** Items are read once, on mount. Give the wrapper a size. */
export function GrimoireTabs({ onChange, className, style, ...options }: GrimoireTabsProps) {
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
    el.addEventListener('grimoire-tabs:change', hear)
    return () => { el.removeEventListener('grimoire-tabs:change', hear); piece.current?.destroy(); piece.current = null }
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
export default GrimoireTabs
