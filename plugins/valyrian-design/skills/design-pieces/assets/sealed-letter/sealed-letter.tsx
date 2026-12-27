'use client';
import { useEffect, useRef, type CSSProperties } from 'react'
// @ts-ignore plain ES module, no type file needed
import { mount } from './sealed-letter.js'

type Words = string | Node | Array<string | Node>
export interface LetterText {
  /** Short line on the outside of the folded letter. */
  cover?: Words
  /** Top panel: place and date, greeting, first line. */
  head?: Words
  /** Middle panel. About 60 words fit. */
  body?: Words
  /** Bottom panel: last line and signature. */
  foot?: Words
}
export interface SealedLetterProps {
  letter?: LetterText
  sealLabel?: string
  foldLabel?: string
  /** Start unfolded. */
  open?: boolean
  /** Picture used when WebGL is missing. */
  fallback?: string
  onToggle?: (open: boolean) => void
  onSnap?: () => void
  className?: string
  style?: CSSProperties
}

/** Options are read once, on mount. Give the wrapper a size. */
export function SealedLetter({ onToggle, onSnap, className, style, ...options }: SealedLetterProps) {
  const host = useRef<HTMLDivElement>(null)
  const calls = useRef({ onToggle, onSnap })
  calls.current = { onToggle, onSnap }
  useEffect(() => {
    const el = host.current!
    const given = Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined))
    const piece = mount(el, given)
    const toggle = (e: Event) => calls.current.onToggle?.((e as CustomEvent<{ open: boolean }>).detail.open)
    const snap = () => calls.current.onSnap?.()
    el.addEventListener('sealed-letter:toggle', toggle)
    el.addEventListener('sealed-letter:snap', snap)
    return () => {
      el.removeEventListener('sealed-letter:toggle', toggle)
      el.removeEventListener('sealed-letter:snap', snap)
      piece.destroy()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <div ref={host} className={className} style={{ position: 'relative', height: '100%', ...style }} />
}
export default SealedLetter
