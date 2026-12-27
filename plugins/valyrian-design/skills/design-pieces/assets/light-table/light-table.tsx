'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './light-table.js';

export type LightTableItem = { src: string; large?: string; alt?: string; caption?: string; width?: number; height?: number };
export type LightTableProps = {
  /** Pictures in reading order. `large` is the file the loupe and the full view use. */
  items: (LightTableItem | string)[];
  /** What the region is called for screen readers. */
  label?: string;
  /** How much the loupe magnifies. */
  zoom?: number;
  /** Whether the loupe starts on the table. */
  loupe?: boolean;
  /** Any CSS colour round the table. */
  stage?: string;
  onOpen?: (e: { index: number; item: LightTableItem }) => void;
  className?: string; style?: CSSProperties;
};

export function LightTable({ items, label, zoom, loupe, stage, onOpen, className, style }: LightTableProps) {
  const box = useRef<HTMLDivElement>(null);
  const call = useRef(onOpen); call.current = onOpen;
  const rows = JSON.stringify(items);
  useEffect(() => {
    const api = mount(box.current!, { items: JSON.parse(rows), label, zoom, loupe, stage, onOpen: (e: { index: number; item: LightTableItem }) => call.current?.(e) });
    return () => api.destroy();
  }, [rows, label, zoom, loupe, stage]);
  return <div ref={box} className={className} style={style} />;
}
