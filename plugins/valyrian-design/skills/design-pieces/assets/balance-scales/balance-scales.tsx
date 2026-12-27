'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './balance-scales.js';

export interface BalanceValue { /** the right side's share */ value: number; /** the left side's share */ left: number }
export interface BalanceScalesApi { value: number; readonly slider: HTMLElement; destroy(): void }
export interface BalanceScalesProps {
  /** Left and right names. */
  labels: [string, string];
  /** The right side's share. */
  value?: number;
  /** What one coin is worth, and the whole. total / step gives the number of coins, 28 at most. */
  step?: number; total?: number;
  format?: (n: number) => string;
  /** Spoken name of the slider. */
  label?: string;
  /** Form field name; the hidden field holds the right side's share. */
  name?: string;
  disabled?: boolean; sound?: boolean;
  /** Every step, while dragging. */
  onInput?: (v: BalanceValue) => void;
  /** Once, when the hand lets go. */
  onChange?: (v: BalanceValue) => void;
  /** Any CSS colour for the surface round the object. Lettering turns light or dark to suit it. */
  stage?: string;
  /** 'fade' dissolves the picture into the page, so there is no rectangle. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
}

/** Needs a parent with a size: it fills the box it is given. */
export function BalanceScales({ value, format, onInput, onChange, className, style, ...options }: BalanceScalesProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<BalanceScalesApi | null>(null);
  const calls = useRef({ format, onInput, onChange }); calls.current = { format, onInput, onChange };
  const start = useRef(value), key = JSON.stringify(options), formats = !!format;
  useEffect(() => {
    const el = host.current!, scales: BalanceScalesApi = mount(el, { ...options, ...(start.current == null ? {} : { value: start.current }), ...(formats ? { format: (n: number) => calls.current.format!(n) } : {}) });
    api.current = scales; const ac = new AbortController(), detail = (e: Event) => (e as CustomEvent<BalanceValue>).detail;
    el.addEventListener('balance-scales:input', (e) => { start.current = detail(e).value; calls.current.onInput?.(detail(e)); }, { signal: ac.signal });
    el.addEventListener('balance-scales:change', (e) => calls.current.onChange?.(detail(e)), { signal: ac.signal });
    return () => { ac.abort(); scales.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, formats]);
  useEffect(() => { if (value != null && api.current && api.current.value !== value) { start.current = value; api.current.value = value; } }, [value]);
  return <div ref={host} className={className} style={{ position: 'relative', width: '100%', height: '100%', ...style }} />;
}
