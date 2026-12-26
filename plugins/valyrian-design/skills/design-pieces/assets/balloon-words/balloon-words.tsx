'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './balloon-words.js';

export type BalloonWordsProps = {
  /** Up to 8 letters. A space leaves a gap. */
  word: string;
  material?: 'foil' | 'latex';
  /** Used in turn, as #rrggbb. */
  colors?: string[];
  wall?: string; cord?: string;
  /** Quiet squeaks when letters rub, only after the first press. Off unless you ask. */
  sound?: boolean;
  /** What the button that pushes them is called. */
  label?: string;
  onBump?: (bump: { a: string; b: string; force: number }) => void;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 520px. */
export function BalloonWords({ onBump, className, style, ...options }: BalloonWordsProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ update(o: object): void; push(dir?: number): void; destroy(): void } | null>(null);
  const call = useRef(onBump); call.current = onBump;
  const first = useRef(options), key = JSON.stringify(options), shown = useRef(key);
  useEffect(() => {
    const el = box.current!, bump = (e: Event) => call.current?.((e as CustomEvent<{ a: string; b: string; force: number }>).detail);
    el.addEventListener('balloon-words:bump', bump); api.current = mount(el, first.current);
    return () => { el.removeEventListener('balloon-words:bump', bump); api.current?.destroy(); api.current = null; };
  }, []);
  useEffect(() => { if (shown.current !== key) { shown.current = key; api.current?.update(JSON.parse(key)); } }, [key]);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
