'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './order-rail.js';

export type OrderRailProps = {
  items: { qty: number; name: string; price: number }[];
  currency?: string;
  locale?: string;
  table?: string;
  connect?: string;
  /** Ask your server for a test order. Throw to show the error. */
  onTest?: () => unknown | Promise<unknown>;
  minHeight?: string;
  labels?: Record<string, string>;
  className?: string;
  style?: CSSProperties;
};

export function OrderRail({ className, style, ...options }: OrderRailProps) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(options);
  latest.current = options;
  // Functions are kept by reference and do not rebuild the piece; everything else does when it changes.
  const words = JSON.stringify(options);
  useEffect(() => {
    const now: Record<string, unknown> = { ...latest.current };
    for (const [key, value] of Object.entries(now)) {
      if (typeof value === 'function') now[key] = (...args: unknown[]) => (latest.current as unknown as Record<string, (...a: unknown[]) => unknown>)[key](...args);
    }
    const piece = mount(host.current!, now);
    return () => piece.destroy();
  }, [words]);

  return <div ref={host} className={className} style={style} />;
}
