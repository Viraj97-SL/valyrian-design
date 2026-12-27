'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './price-tag.js';

export type TagSide = 'front' | 'back';
export type PriceTagProps = {
  name: string;
  /** One short line under the name. */
  note?: string;
  /** Printed as you write it, with its currency. */
  price: string;
  size?: string;
  /** Up to about six rows for the back: label and value. */
  details?: [label: string, value: string][];
  footer?: string;
  /** Colours as #rrggbb. */
  ink?: string; paper?: string;
  /** The colour of the card's painted edge. Or 'fade', which dissolves the picture into the page. */
  edge?: string;
  /** The painted edge's colour when edge is 'fade'. */
  edgeColor?: string;
  /** Any CSS colour to dye the linen, met exactly on screen. It and the soft edge are read when the tag is made. */
  stage?: string;
  /** Controlled side. Leave out to let the tag keep its own. */
  side?: TagSide;
  onFlip?: (side: TagSide) => void;
  /** Said after the front text by screen readers. */
  hint?: string;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 520px. */
export function PriceTag({ side, onFlip, className, style, ...text }: PriceTagProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ side: TagSide; flip(s?: TagSide): void; update(o: object): void; destroy(): void } | null>(null);
  const call = useRef(onFlip); call.current = onFlip;
  const first = useRef({ side: side ?? 'front', ...text }), key = JSON.stringify(text);
  useEffect(() => {
    const el = box.current!, flip = (e: Event) => call.current?.((e as CustomEvent<{ side: TagSide }>).detail.side);
    el.addEventListener('price-tag:flip', flip); api.current = mount(el, first.current);
    return () => { el.removeEventListener('price-tag:flip', flip); api.current?.destroy(); api.current = null; };
  }, []);
  useEffect(() => { api.current?.update(JSON.parse(key)); }, [key]);
  useEffect(() => { if (side && api.current?.side !== side) api.current?.flip(side); }, [side]);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
