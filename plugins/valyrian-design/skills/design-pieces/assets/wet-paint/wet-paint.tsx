'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './wet-paint.js';

export type WetPaintProps = {
  /** The wall clock in timeZone, as '2027-01-04T15:00'. */
  until: string;
  /** An IANA zone such as 'Europe/London'. */
  timeZone: string;
  now?: () => Date;
  locale?: string;
  phone?: string;
  email?: string;
  labels?: Record<string, string>;
  className?: string;
  style?: CSSProperties;
};

export function WetPaint({ className, style, ...options }: WetPaintProps) {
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
