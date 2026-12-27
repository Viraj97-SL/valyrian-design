'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './price-scale.js';

export interface PriceRules {
  currency?: string;
  /** Money is always a decimal string, never a number: '12.00'. */
  base?: string;
  included?: number;
  per?: number;
  tiers: { upTo?: number; price: string }[];
  mode?: 'graduated' | 'volume';
  blocks?: 'exact' | 'started';
  minimum?: string;
}
export interface PriceChange { units: number; total: number; text: string }
export interface PriceScaleProps {
  rules: PriceRules;
  value?: number;
  step?: number;
  max?: number;
  dialMax?: number;
  /** Weight sizes, largest and second largest. */
  weights?: number[];
  unit?: string; unitLabel?: string; lineLabel?: string; title?: string; baseLabel?: string; note?: string;
  locale?: string;
  /** Other words on screen or read aloud: included, total, minimum, per, each, more, over, add, remove, put, said. */
  words?: Record<string, string>;
  onChange?: (change: PriceChange) => void;
  className?: string; style?: CSSProperties;
}
type Api = { setValue(n: number): void; readonly value: number; destroy(): void };

export function PriceScale({ value, onChange, className, style, ...options }: PriceScaleProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const call = useRef(onChange); call.current = onChange;
  const amount = useRef(value); amount.current = value;
  const key = JSON.stringify(options);
  useEffect(() => {
    const scale: Api = mount(host.current!, { ...options, ...(amount.current != null ? { value: amount.current } : {}), onChange: (c: PriceChange) => call.current?.(c) });
    api.current = scale;
    return () => { scale.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => { if (value != null && api.current && api.current.value !== value) api.current.setValue(value); }, [value]);
  return <div ref={host} className={className} style={style} />;
}
