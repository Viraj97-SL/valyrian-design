'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './candle-timer.js';

export type CandleTimerProps = {
  /** 0 to 1. */
  value: number;
  label?: string;
  done?: string;
  showValue?: boolean;
  onDone?: () => void;
  className?: string;
  style?: CSSProperties;
};

export function CandleTimer({ value, label, done, showValue, onDone, className, style }: CandleTimerProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<ReturnType<typeof mount>>();
  const heard = useRef(onDone);
  heard.current = onDone;

  useEffect(() => {
    const el = host.current!;
    const given = Object.fromEntries(Object.entries({ value, label, done, showValue }).filter(([, v]) => v !== undefined));
    api.current = mount(el, given);
    const finished = () => heard.current?.();
    el.addEventListener('candle-timer:done', finished);
    return () => {
      el.removeEventListener('candle-timer:done', finished);
      api.current?.destroy();
    };
  }, [label, done, showValue]);

  useEffect(() => {
    api.current?.set(value);
  }, [value]);

  return <div ref={host} className={className} style={{ height: 520, ...style }} />;
}
