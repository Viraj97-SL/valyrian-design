'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-expect-error plain ES module without type declarations
import { mount } from './ember-ring.js';

export interface EmberRingProps {
  /** Progress from 0 to `max`. Leave undefined for an unknown wait. */
  value?: number;
  max?: number;
  /** Accessible name. */
  label?: string;
  showValue?: boolean;
  busyText?: string;
  doneText?: string;
  /** Let a pointer fan the iron and strike it. */
  interactive?: boolean;
  /** Icon mode: no ground, no number, clear background. 'auto' switches at 160 px. */
  small?: boolean | 'auto';
  /** Image shown when WebGL2 is not available. */
  fallback?: string;
  onComplete?: () => void;
  onCooled?: () => void;
  className?: string;
  style?: CSSProperties;
}

interface EmberRingApi { set(value: number): void; indeterminate: boolean; strike(angle?: number, strength?: number): void; destroy(): void }

export function EmberRing({ value, max, label, showValue, busyText, doneText, interactive, small, fallback, onComplete, onCooled, className, style }: EmberRingProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<EmberRingApi | null>(null);
  const calls = useRef({ onComplete, onCooled });
  calls.current = { onComplete, onCooled };

  useEffect(() => {
    const el = host.current!;
    const given = Object.fromEntries(Object.entries({ max, label, showValue, busyText, doneText, interactive, small, fallback }).filter(([, v]) => v !== undefined));
    api.current = mount(el, { ...given, value: value ?? 0, indeterminate: value === undefined });
    const done = () => calls.current.onComplete?.(), cooled = () => calls.current.onCooled?.();
    el.addEventListener('complete', done); el.addEventListener('cooled', cooled);
    return () => { el.removeEventListener('complete', done); el.removeEventListener('cooled', cooled); api.current?.destroy(); api.current = null; };
  }, [max, label, showValue, busyText, doneText, interactive, small, fallback]);

  useEffect(() => {
    if (!api.current) return;
    if (value === undefined) api.current.indeterminate = true; else api.current.set(value);
  }, [value]);

  return <div ref={host} className={className} style={{ width: '100%', height: '100%', ...style }} />;
}
