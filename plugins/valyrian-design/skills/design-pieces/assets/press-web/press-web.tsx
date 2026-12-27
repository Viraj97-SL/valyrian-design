'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './press-web.js';

export type PressWebItem = { kicker?: string; title?: string; text?: string; href?: string };
export type PressWebProps = {
  /** Words and pictures, in reading order. Any number. */
  items: (PressWebItem | string)[];
  /** The name printed along the top of the sheet. */
  masthead?: string;
  /** How the room is lit. */
  light?: 'day' | 'night';
  /** Height of the press in pixels, without the list. */
  height?: number;
  /** Page or wall colour, any CSS colour. */
  stage?: string;
  /** 'fade' melts the ends into the page. */
  edge?: 'fade';
  /** Pixels a second. */
  speed?: number;
  /** What the region is called for screen readers. */
  label?: string;
  onSelect?: (picked: { index: number; item: PressWebItem }) => void;
  className?: string; style?: CSSProperties;
};

/** The press is as wide as its box; the list of notices follows under it. */
export function PressWeb({ items, onSelect, className, style, ...options }: PressWebProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ setItems(next: unknown[]): void; destroy(): void } | null>(null);
  const select = useRef(onSelect); select.current = onSelect;
  const key = JSON.stringify(options), rows = JSON.stringify(items), shown = useRef('');
  useEffect(() => {
    shown.current = rows;
    api.current = mount(box.current!, { ...JSON.parse(key), items: JSON.parse(rows), onSelect: (picked: { index: number; item: PressWebItem }) => select.current?.(picked) });
    return () => { api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- new items are handed over below, without a remount
  }, [key]);
  useEffect(() => { if (shown.current !== rows) { shown.current = rows; api.current?.setItems(JSON.parse(rows)); } }, [rows]);
  return <div ref={box} className={className} style={{ ...style }} />;
}
