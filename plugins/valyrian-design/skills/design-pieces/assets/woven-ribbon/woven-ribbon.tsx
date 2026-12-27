'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './woven-ribbon.js';

export type WovenRibbonItem = { title?: string; text?: string; logo?: string; href?: string };
export type WovenRibbonProps = {
  /** Words and pictures, in reading order. Any number. */
  items: (WovenRibbonItem | string)[];
  /** Colour of the tape. */
  ribbon?: string;
  /** Colour of the lettering; ignored if it cannot be read on the tape. */
  thread?: string;
  /** 64 to 120 pixels. */
  height?: number;
  /** Page or wall colour, any CSS colour. */
  stage?: string;
  /** 'fade' melts the ends into the page. */
  edge?: 'fade';
  /** Pixels a second. */
  speed?: number;
  /** What the region is called for screen readers. */
  label?: string;
  onSelect?: (picked: { index: number; item: WovenRibbonItem }) => void;
  className?: string; style?: CSSProperties;
};

/** A strip as wide as its box, 88px tall unless you say otherwise. */
export function WovenRibbon({ items, onSelect, className, style, ...options }: WovenRibbonProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ setItems(next: unknown[]): void; destroy(): void } | null>(null);
  const select = useRef(onSelect); select.current = onSelect;
  const key = JSON.stringify(options), rows = JSON.stringify(items), shown = useRef('');
  useEffect(() => {
    shown.current = rows;
    api.current = mount(box.current!, { ...JSON.parse(key), items: JSON.parse(rows), onSelect: (picked: { index: number; item: WovenRibbonItem }) => select.current?.(picked) });
    return () => { api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- new items are handed over below, without a remount
  }, [key]);
  useEffect(() => { if (shown.current !== rows) { shown.current = rows; api.current?.setItems(JSON.parse(rows)); } }, [rows]);
  return <div ref={box} className={className} style={{ height: options.height ?? 88, ...style }} />;
}
