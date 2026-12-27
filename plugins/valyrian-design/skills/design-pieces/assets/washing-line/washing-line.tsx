'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './washing-line.js';

export type WashingLineItem = { title?: string; text?: string; image?: string; alt?: string; href?: string; width?: number; height?: number };
export type WashingLineProps = {
  /** Words and pictures, in reading order. Any number. */
  items: (WashingLineItem | string)[];
  /** Page or wall colour, any CSS colour. */
  stage?: string;
  /** 'fade' melts the ends into the page. */
  edge?: 'fade';
  /** Pixels a second. */
  speed?: number;
  /** What the region is called for screen readers. */
  label?: string;
  onSelect?: (picked: { index: number; item: WashingLineItem }) => void;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 460px. */
export function WashingLine({ items, onSelect, className, style, ...options }: WashingLineProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ setItems(next: unknown[]): void; destroy(): void } | null>(null);
  const select = useRef(onSelect); select.current = onSelect;
  const key = JSON.stringify(options), rows = JSON.stringify(items), shown = useRef('');
  useEffect(() => {
    shown.current = rows;
    api.current = mount(box.current!, { ...JSON.parse(key), items: JSON.parse(rows), onSelect: (picked: { index: number; item: WashingLineItem }) => select.current?.(picked) });
    return () => { api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- new items are handed over below, without a remount
  }, [key]);
  useEffect(() => { if (shown.current !== rows) { shown.current = rows; api.current?.setItems(JSON.parse(rows)); } }, [rows]);
  return <div ref={box} className={className} style={{ height: 460, ...style }} />;
}
