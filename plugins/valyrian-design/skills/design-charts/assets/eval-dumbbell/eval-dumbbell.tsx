'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './eval-dumbbell.js';

/** Each task holds the counts of the paired 2x2 table: the same items scored by both versions. */
export type EvalDumbbellData = {
  from?: string; to?: string;
  tasks: { name: string; both?: number; oldOnly?: number; newOnly?: number; neither?: number }[];
  kicker?: string; note?: string;
};
export type EvalDumbbellProps = {
  /** Undefined or null shows the loading state. */
  data?: EvalDumbbellData | null;
  theme?: 'auto' | 'light' | 'dark';
  /** false: no material, just the chart on the page's own background, re-inked to 4.5:1. */
  frame?: boolean;
  /** That background, when it cannot be read from the page (a picture or gradient). */
  background?: string;
  /** Shows the error state with this message. */
  error?: string;
  /** Bootstrap draws, interval level, and the fewest items that get a verdict. */
  B?: number;
  level?: number;
  minN?: number;
  className?: string; style?: CSSProperties;
};

export function EvalDumbbell({ className, style, ...options }: EvalDumbbellProps) {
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
  }, [options.data, options.theme, options.frame, options.background, options.error, options.B, options.level, options.minN]);
  return <div ref={box} className={className} style={style} />;
}
