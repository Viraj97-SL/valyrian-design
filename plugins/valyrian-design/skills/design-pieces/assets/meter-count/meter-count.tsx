'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './meter-count.js';

export type MeterSource = { name: string; /** The day it was read, as YYYY-MM-DD. */ date: string; url?: string };
export type MeterCountProps = {
  value: number;
  /** Required: without a name and a date nothing is shown, and the console says why. */
  source: MeterSource;
  /** The last published value: the drums roll from here. */
  previous?: number;
  /** A key under which the last value this visitor saw is kept, to roll from. */
  remember?: string;
  unit?: string; label?: string; since?: string; note?: string;
  cardTitle?: string; sourceWord?: string; readWord?: string;
  /** Red drums for decimal places, up to 3. */
  decimals?: number;
  digits?: number; locale?: string;
  /** Any CSS colour for the wall. */
  stage?: string;
  edge?: 'fade';
  onRefused?: (reason: string) => void;
  className?: string; style?: CSSProperties;
};
type Api = { update(next: object): boolean; destroy(): void };

export function MeterCount({ className, style, onRefused, value, source, ...rest }: MeterCountProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const told = useRef(onRefused); told.current = onRefused;
  const look = JSON.stringify(rest), reading = JSON.stringify({ value, source });
  const made = useRef('');
  useEffect(() => {
    const el = box.current!, refused = (e: Event) => told.current?.((e as CustomEvent<{ reason: string }>).detail.reason);
    el.addEventListener('meter-count:refused', refused);
    api.current = mount(el, { ...JSON.parse(look), ...JSON.parse(reading) });
    made.current = reading;
    return () => { el.removeEventListener('meter-count:refused', refused); api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look]);
  useEffect(() => { if (made.current !== reading) { made.current = reading; api.current?.update(JSON.parse(reading)); } }, [reading]);
  return <div ref={box} className={className} style={{ display: 'grid', ...style }} />;
}
