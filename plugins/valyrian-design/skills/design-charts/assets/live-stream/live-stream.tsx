'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './live-stream.js';

/** t is in seconds; value is null when there was no reading. */
export type LivePoint = { t: number; value: number | null; state: string };
export type LiveStreamData = {
  points: LivePoint[];
  /** The time now, in the same seconds. Without it the newest point counts as now, so nothing looks stale. */
  now?: number;
  staleAfter?: number;
  limit?: number; name?: string; unit?: string;
  states?: { ok?: string; slow?: string; down?: string };
  kicker?: string; note?: string;
};
export type LiveStreamProps = {
  /** Undefined or null shows the loading state. */
  data?: LiveStreamData | null;
  theme?: 'auto' | 'light' | 'dark';
  /** false: no material, just the chart on the page's own background, re-inked to 4.5:1. */
  frame?: boolean;
  /** That background, when it cannot be read from the page (a picture or gradient). */
  background?: string;
  /** Shows the error state with this message. */
  error?: string;
  /** Called once a second for the next reading. Keep the same function between renders. */
  source?: (now: number) => LivePoint;
  className?: string; style?: CSSProperties;
};

export function LiveStream({ className, style, ...options }: LiveStreamProps) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<{ update(next: object): void; destroy(): void } | null>(null);
  useEffect(() => {
    api.current = mount(box.current!, {});
    return () => { api.current?.destroy(); api.current = null; };
  }, []);
  // Only props that were given are handed over, so what the reader has set stays set.
  useEffect(() => {
    const given = Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined));
    api.current?.update({ data: undefined, error: undefined, ...given });
  }, [options.data, options.theme, options.frame, options.background, options.error, options.source]);
  return <div ref={box} className={className} style={style} />;
}
