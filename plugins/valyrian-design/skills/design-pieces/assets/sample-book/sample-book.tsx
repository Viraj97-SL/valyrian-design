'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './sample-book.js';

export type SampleBookItem = { src: string; large?: string; alt?: string; caption?: string; width?: number; height?: number };
export type SampleBookTurn = { index: number; items: SampleBookItem[] };
export type SampleBookProps = {
  /** Pictures in page order. A bare address works too. */
  items: (SampleBookItem | string)[];
  /** What the region is called for screen readers. */
  label?: string;
  /** Page to open at, counted from 0. */
  start?: number;
  /** Any CSS colour in place of the plaster. */
  stage?: string;
  /** Milliseconds for one turn. */
  duration?: number;
  onTurn?: (e: SampleBookTurn) => void;
  onOpen?: (e: { index: number; item: SampleBookItem }) => void;
  className?: string; style?: CSSProperties;
};

export function SampleBook({ items, label, start, stage, duration, onTurn, onOpen, className, style }: SampleBookProps) {
  const box = useRef<HTMLDivElement>(null);
  const calls = useRef({ onTurn, onOpen }); calls.current = { onTurn, onOpen };
  const rows = JSON.stringify(items);
  useEffect(() => {
    const api = mount(box.current!, {
      items: JSON.parse(rows), label, start, stage, duration,
      onTurn: (e: SampleBookTurn) => calls.current.onTurn?.(e),
      onOpen: (e: { index: number; item: SampleBookItem }) => calls.current.onOpen?.(e),
    });
    return () => api.destroy();
  }, [rows, label, start, stage, duration]);
  return <div ref={box} className={className} style={style} />;
}
