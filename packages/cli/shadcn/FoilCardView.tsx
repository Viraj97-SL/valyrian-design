'use client';
// Added by valyrian-design: The Slack Tide. The piece itself is in the served valyrian/foil-card/ folder.
// The component from the library, with only its import of the runtime changed.
import { useEffect, useRef, type CSSProperties } from 'react'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mount: any;
/** Hands over the runtime once it has loaded. */
export const provide = (loaded: unknown) => { mount = loaded; };

export type CardSide = 'front' | 'back'
export interface FoilCardProps {
  /** Name read out before the side that is showing. */
  label?: string
  /** What each side shows, for screen readers. Match these to the artwork. */
  front?: string
  back?: string
  /** Linear RGB of the wall behind the card. */
  stage?: string | [number, number, number]
  /** 0.5 halves the texture size for small cards. */
  quality?: number
  turnOnPress?: boolean
  /** Picture used when WebGL is missing. */
  fallback?: string
  onTurn?: (side: CardSide) => void
  /** 'fade' dissolves the picture into the page, so there is no rectangle. */
  edge?: 'fade';
  className?: string
  style?: CSSProperties
}

/** Options are read once, on mount. Give the wrapper a size. */
export function FoilCard({ onTurn, className, style, ...options }: FoilCardProps) {
  const host = useRef<HTMLDivElement>(null)
  const turned = useRef(onTurn)
  turned.current = onTurn
  useEffect(() => {
    const el = host.current!
    const given = Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined))
    const piece = mount(el, given)
    const hear = (e: Event) => turned.current?.((e as CustomEvent<{ side: CardSide }>).detail.side)
    el.addEventListener('foil-card:turn', hear)
    return () => { el.removeEventListener('foil-card:turn', hear); piece.destroy() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <div ref={host} className={className} style={{ position: 'relative', height: '100%', ...style }} />
}
export default FoilCard
