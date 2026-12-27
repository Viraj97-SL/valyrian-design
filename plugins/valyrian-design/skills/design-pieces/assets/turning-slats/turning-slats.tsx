'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './turning-slats.js';

export type TurningSlatsPair = { before: string; after: string; caption?: string; width?: number; height?: number };
export type TurningSlatsProps = {
  /** One pair or many. */
  items: TurningSlatsPair[];
  beforeLabel?: string;
  afterLabel?: string;
  /** Where the handle starts, 0 (before) to 1 (after). */
  position?: number;
  /** Width over height of the window. Taken from the before picture if left out. */
  aspect?: number;
  /** Any CSS colour in place of the limewash. */
  stage?: string;
  label?: string;
  onChange?: (e: { position: number; index: number }) => void;
  className?: string; style?: CSSProperties;
};

export function TurningSlats({ items, beforeLabel, afterLabel, position, aspect, stage, label, onChange, className, style }: TurningSlatsProps) {
  const box = useRef<HTMLDivElement>(null);
  const call = useRef(onChange); call.current = onChange;
  const rows = JSON.stringify(items);
  useEffect(() => {
    const api = mount(box.current!, { items: JSON.parse(rows), beforeLabel, afterLabel, position, aspect, stage, label, onChange: (e: { position: number; index: number }) => call.current?.(e) });
    return () => api.destroy();
  }, [rows, beforeLabel, afterLabel, position, aspect, stage, label]);
  return <div ref={box} className={className} style={style} />;
}
