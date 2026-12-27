'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './beeswarm.js';

export type BeeswarmData = {
  values: number[];
  /** 'minutes' is written out as minutes and hours. */
  unit?: string;
  item?: string; items?: string;
  /** Values past this are marked. */
  limit?: number; limitLabel?: string;
  kicker?: string; note?: string;
};
export type BeeswarmProps = {
  /** Undefined or null shows the loading state. */
  data?: BeeswarmData | null;
  theme?: 'auto' | 'light' | 'dark';
  /** false: no material, just the chart on the page's own background, re-inked to 4.5:1. */
  frame?: boolean;
  /** That background, when it cannot be read from the page (a picture or gradient). */
  background?: string;
  /** Shows the error state with this message. */
  error?: string;
  view?: 'swarm' | 'histogram';
  height?: number;
  className?: string; style?: CSSProperties;
};

export function Beeswarm({ className, style, ...options }: BeeswarmProps) {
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
  }, [options.data, options.theme, options.frame, options.background, options.error, options.view, options.height]);
  return <div ref={box} className={className} style={style} />;
}
