'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './door-sign.js';

/** Opening spans in the shop's own clock, such as ['09:00', '17:30']. */
export type Span = [string, string];
export type DoorSignProps = {
  headline?: string;
  reason?: string;
  doubt?: string;
  /** An IANA zone such as 'Europe/London'. */
  timeZone: string;
  hours: Partial<Record<'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat', Span[]>>;
  /** Your bank holidays and special days, as the shop's dates. */
  holidays?: (string | { date: string; hours?: Span[] })[];
  phone?: string;
  locale?: string;
  /** When set, no note can be left and this is shown instead. */
  closed?: string;
  labels?: Record<string, string>;
  /** Deliver the note. Throw to show the error and keep the words. */
  onNote?: (note: { note: string; contact: string }) => unknown | Promise<unknown>;
  className?: string;
  style?: CSSProperties;
};

export function DoorSign({ onNote, className, style, ...options }: DoorSignProps) {
  const host = useRef<HTMLDivElement>(null);
  const send = useRef(onNote);
  send.current = onNote;
  const words = JSON.stringify(options);
  const connected = Boolean(onNote);
  useEffect(() => {
    const sign = mount(host.current!, { ...options, onNote: connected ? (n: { note: string; contact: string }) => send.current!(n) : undefined });
    return () => sign.destroy();
  }, [words, connected]);

  return <div ref={host} className={className} style={style} />;
}
