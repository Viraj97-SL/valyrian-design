'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './book-spines.js';

export type Book = {
  label: string;
  /** Your own key, handed back in onChange. */
  id?: string;
  /** Id of the tabpanel this book shows. The piece hides the others. */
  panel?: string;
  /** Give every item an href to get page navigation in place of tabs. */
  href?: string;
  /** Cloth and foil as #rrggbb, thickness and height in tenths of a metre or so (0.46 by 2.36). */
  cloth?: string; foil?: string; t?: number; h?: number;
};
export type BookSpinesProps = {
  /** Two to eight. Keep labels short: they run down the spine. */
  items: (string | Book)[];
  /** Name of the control, for screen readers. */
  label: string;
  /** The chosen book. */
  selected?: number;
  /** The wall behind the shelf, as #rrggbb. */
  wall?: string;
  onChange?: (change: { index: number; label: string; id?: string }) => void;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 520px. */
export function BookSpines({ items, selected = 0, onChange, className, style, ...options }: BookSpinesProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ select(i: number): void; destroy(): void } | null>(null);
  const calls = useRef({ onChange, selected }); calls.current = { onChange, selected };
  const key = JSON.stringify({ ...options, items });
  useEffect(() => {
    const el = box.current!, change = (e: Event) => calls.current.onChange?.((e as CustomEvent<{ index: number; label: string; id?: string }>).detail);
    el.addEventListener('book-spines:change', change); api.current = mount(el, { ...JSON.parse(key), selected: calls.current.selected });
    return () => { el.removeEventListener('book-spines:change', change); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { api.current?.select(selected); }, [selected]);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
