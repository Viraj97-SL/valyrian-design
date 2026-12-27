'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './luggage-tag.js';

export type TagSide = 'front' | 'back';
export type LuggageTagProps = {
  /** One to three initials, pressed in gold on the front. */
  mark?: string;
  title?: string;
  /** The line at the head of the card on the back. */
  note?: string;
  /** Up to four rows for the card: label and value. */
  details?: [label: string, value: string][];
  /** Controlled side. Leave out to let the tag keep its own. */
  side?: TagSide;
  onFlip?: (side: TagSide) => void;
  hint?: string;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 520px. */
export function LuggageTag({ side, onFlip, className, style, ...text }: LuggageTagProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ side: TagSide; flip(s?: TagSide): void; update(o: object): void; destroy(): void } | null>(null);
  const call = useRef(onFlip); call.current = onFlip;
  const first = useRef({ side: side ?? 'front', ...text }), key = JSON.stringify(text);
  useEffect(() => {
    const el = box.current!, flip = (e: Event) => call.current?.((e as CustomEvent<{ side: TagSide }>).detail.side);
    el.addEventListener('luggage-tag:flip', flip); api.current = mount(el, first.current);
    return () => { el.removeEventListener('luggage-tag:flip', flip); api.current?.destroy(); api.current = null; };
  }, []);
  useEffect(() => { api.current?.update(JSON.parse(key)); }, [key]);
  useEffect(() => { if (side && api.current?.side !== side) api.current?.flip(side); }, [side]);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
