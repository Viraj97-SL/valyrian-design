'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './citrus-slice.js';

export type CitrusSliceProps = {
  /** How many are in the basket. */
  count?: number;
  /** Fires at once on every press with the new count. */
  onAdd?: (count: number) => void;
  /** Fires when the drop reaches the number. */
  onSettle?: (count: number) => void;
  label?: string;
  max?: number;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 520px. */
export function CitrusSlice({ count = 0, onAdd, onSettle, label, max, className, style }: CitrusSliceProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ count: number; destroy(): void } | null>(null);
  const calls = useRef({ onAdd, onSettle }); calls.current = { onAdd, onSettle };
  const now = useRef(count); now.current = count;
  useEffect(() => {
    const el = box.current!, read = (e: Event) => (e as CustomEvent<{ count: number }>).detail.count, add = (e: Event) => calls.current.onAdd?.(read(e)), settle = (e: Event) => calls.current.onSettle?.(read(e));
    el.addEventListener('citrus-slice:add', add); el.addEventListener('citrus-slice:settle', settle);
    api.current = mount(el, { count: now.current, label: label ?? 'Add to basket', max: max ?? 99 });
    return () => { el.removeEventListener('citrus-slice:add', add); el.removeEventListener('citrus-slice:settle', settle); api.current?.destroy(); api.current = null; };
  }, [label, max]);
  useEffect(() => { if (api.current && api.current.count !== count) api.current.count = count; }, [count]);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
