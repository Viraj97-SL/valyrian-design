'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './visitors-book.js';

export type Guest = string | { name: string; from?: string };
export type VisitorsBookProps = {
  headline?: string;
  reason?: string;
  doubt?: string;
  /** Real guests who agreed to be shown. Empty by default. */
  guests?: Guest[];
  closed?: string;
  labels?: Record<string, string>;
  /** Add the address to your list. Throw to show the error and keep the words. */
  onSign?: (signature: { email: string }) => unknown | Promise<unknown>;
  className?: string;
  style?: CSSProperties;
};

export function VisitorsBook({ onSign, className, style, ...options }: VisitorsBookProps) {
  const host = useRef<HTMLDivElement>(null);
  const sign = useRef(onSign);
  sign.current = onSign;
  const words = JSON.stringify(options);
  const connected = Boolean(onSign);
  useEffect(() => {
    const book = mount(host.current!, { ...options, onSign: connected ? (s: { email: string }) => sign.current!(s) : undefined });
    return () => book.destroy();
  }, [words, connected]);

  return <div ref={host} className={className} style={style} />;
}
