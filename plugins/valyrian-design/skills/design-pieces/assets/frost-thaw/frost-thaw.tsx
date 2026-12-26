'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-expect-error plain ES module without type declarations
import { mount } from './frost-thaw.js';

export interface FrostThawProps {
  /** Progress from 0 to `max`. Lower it and the pane freezes over. Leave undefined for an unknown wait. */
  value?: number;
  max?: number;
  /** Accessible name. */
  label?: string;
  /** Picture that waits behind the glass, roughly square. Defaults to the crown. */
  image?: string;
  /** Read out once the glass is clear. */
  imageAlt?: string;
  showValue?: boolean;
  busyText?: string;
  doneText?: string;
  /** Let a hand on the glass melt it. */
  touch?: boolean;
  /** Image shown when WebGL2 is not available. */
  fallback?: string;
  onComplete?: () => void;
  onFrozen?: () => void;
  className?: string;
  style?: CSSProperties;
}

interface FrostThawApi { set(value: number): void; indeterminate: boolean; freeze(): void; warm(x: number, y: number, strength?: number): void; destroy(): void }

export function FrostThaw({ value, max, label, image, imageAlt, showValue, busyText, doneText, touch, fallback, onComplete, onFrozen, className, style }: FrostThawProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<FrostThawApi | null>(null);
  const calls = useRef({ onComplete, onFrozen });
  calls.current = { onComplete, onFrozen };
  const deps = [max, label, image, imageAlt, showValue, busyText, doneText, touch, fallback];

  useEffect(() => {
    const el = host.current!;
    const given = Object.fromEntries(Object.entries({ max, label, image, imageAlt, showValue, busyText, doneText, touch, fallback }).filter(([, v]) => v !== undefined));
    api.current = mount(el, { ...given, value: value ?? 0, indeterminate: value === undefined });
    const done = () => calls.current.onComplete?.(), frozen = () => calls.current.onFrozen?.();
    el.addEventListener('complete', done); el.addEventListener('frozen', frozen);
    return () => { el.removeEventListener('complete', done); el.removeEventListener('frozen', frozen); api.current?.destroy(); api.current = null; };
  }, deps);

  useEffect(() => {
    if (!api.current) return;
    if (value === undefined) api.current.indeterminate = true; else api.current.set(value);
  }, [value]);

  return <div ref={host} className={className} style={{ width: '100%', height: '100%', ...style }} />;
}
