'use client';
// Added by valyrian-design: The Warden's Ring. The piece itself is in the served valyrian/keyring/ folder.
// The component from the library, with only its import of the runtime changed.
import { useEffect, useRef, type CSSProperties } from 'react'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mount: any;
/** Hands over the runtime once it has loaded. */
export const provide = (loaded: unknown) => { mount = loaded; };

export interface KeyringItem {
  id: string
  label: string
  /** Give every item an href to get links in a nav. Leave it out to get a tablist. */
  href?: string
  /** id of the tab panel this key shows. */
  panel?: string
  metal?: 'brass' | 'bronze' | 'iron' | 'steel'
  /** Which of the five key patterns to use, 0 to 4. */
  shape?: number
}
export interface KeyringProps {
  /** Three to six work best. */
  items?: KeyringItem[]
  /** Section at the front: id or index. Changing it turns the ring. */
  selected?: string | number
  /** Accessible name of the navigation. */
  label?: string
  /** Linear RGB of the wall behind. */
  stage?: [number, number, number]
  /** Soft struck-metal sound on contact. Off by default. */
  sound?: boolean
  fallback?: string
  onChange?: (id: string, index: number) => void
  className?: string
  style?: CSSProperties
}

/** Items are read once, on mount. Give the wrapper a size. */
export function Keyring({ onChange, className, style, ...options }: KeyringProps) {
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
    el.addEventListener('keyring:change', hear)
    return () => { el.removeEventListener('keyring:change', hear); piece.current?.destroy(); piece.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const { selected, items } = options
  useEffect(() => {
    const p = piece.current
    if (!p || selected == null) return
    const id = typeof selected === 'number' ? items?.[selected]?.id : selected
    if (id !== p.selected) p.select(selected)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected])
  return <div ref={host} className={className} style={{ position: 'relative', height: '100%', ...style }} />
}
export default Keyring
