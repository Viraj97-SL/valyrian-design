'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './hours-footer.js';

export type HoursFooterProps = {
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  links?: { title: string; path: string }[];
  timeZone: string;
  hours: Partial<Record<'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat', [string, string][]>>;
  holidays?: (string | { date: string; hours?: [string, string][] })[];
  locale?: string;
  now?: () => Date;
  structuredData?: boolean;
  labels?: Record<string, string>;
  className?: string;
  style?: CSSProperties;
};

export function HoursFooter({ className, style, ...options }: HoursFooterProps) {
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
