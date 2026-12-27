'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './stay-diary.js';

export type Span = { from: string; to: string };
export type Stay = { from: string; to: string; ok: boolean; nights: number; total: number | null };
export type StayDiaryProps = {
  /** Days are 'YYYY-MM-DD'. Check the stay again on your server. */
  id?: string; name?: string; label?: string; help?: string; from?: string; to?: string; today?: string; max?: string;
  closed?: (string | Span)[]; booked?: Span[];
  minNights?: number | { default?: number; ranges?: (Span & { nights: number })[] }; maxNights?: number;
  price?: number | { default?: number; weekend?: number; ranges?: (Span & { price: number })[]; dates?: Record<string, number> };
  locale?: string; currency?: string; weekStart?: number; disabled?: boolean; readonly?: boolean;
  onChange?: (stay: Stay) => void;
  className?: string; style?: CSSProperties;
};

/** For a form that must work before any script runs, put html(options) from the module in your server's page. */
export function StayDiary({ onChange, className, style, ...options }: StayDiaryProps) {
  const host = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange); onChangeRef.current = onChange;
  const words = JSON.stringify(options);
  useEffect(() => {
    const node = host.current!, off = new AbortController();
    node.addEventListener('stay-diary:change', (e) => onChangeRef.current?.((e as CustomEvent).detail), { signal: off.signal });
    const piece = mount(node, { ...options });
    return () => { off.abort(); piece.destroy(); };
  }, [words]);
  return <div key={words} ref={host} className={className} style={style} />;
}
