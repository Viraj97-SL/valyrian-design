'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './time-rule.js';

export type TimeEvent = { /** '1953', '1953-02' or '1953-02-01' */ date: string; title: string; note?: string; href?: string };
export type TimeRuleProps = {
  events: TimeEvent[];
  title?: string; lede?: string;
  /** Where the rule begins and ends. Taken from the events when left out. */
  from?: string; to?: string;
  /** Height of the upright rule on a narrow box. */
  height?: number;
  onChoose?: (event: { date: string; title: string; href?: string }) => boolean | void;
  className?: string; style?: CSSProperties;
};

export function TimeRule({ onChoose, className, style, ...options }: TimeRuleProps) {
  const box = useRef<HTMLDivElement>(null), call = useRef(onChoose); call.current = onChoose;
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, ac = new AbortController();
    el.addEventListener('time-rule:choose', e => { if (call.current?.((e as CustomEvent).detail) === false) e.preventDefault(); }, { signal: ac.signal });
    const t = mount(el, JSON.parse(key));
    return () => { ac.abort(); t.destroy(); };
  }, [key]);
  return <div ref={box} className={className} style={style} />;
}
