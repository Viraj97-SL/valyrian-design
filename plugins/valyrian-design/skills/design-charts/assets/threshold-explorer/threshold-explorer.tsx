'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './threshold-explorer.js';

export type ThresholdExplorerData = {
  /** 1 for the class being looked for, 0 otherwise. */
  labels: (0 | 1)[];
  /** A score of the threshold or more is flagged. */
  scores: number[];
  words?: { positive?: string; negative?: string; item?: string; flagged?: string; passed?: string };
  currency?: string;
  costs?: { fp: number; fn: number };
  threshold?: number;
  kicker?: string; note?: string;
};
export type ThresholdExplorerProps = {
  /** Undefined or null shows the loading state. */
  data?: ThresholdExplorerData | null;
  theme?: 'auto' | 'light' | 'dark';
  /** false: no material, just the chart on the page's own background, re-inked to 4.5:1. */
  frame?: boolean;
  /** That background, when it cannot be read from the page (a picture or gradient). */
  background?: string;
  /** Shows the error state with this message. */
  error?: string;
  threshold?: number;
  costs?: { fp: number; fn: number };
  className?: string; style?: CSSProperties;
};

export function ThresholdExplorer({ className, style, ...options }: ThresholdExplorerProps) {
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
  }, [options.data, options.theme, options.frame, options.background, options.error, options.threshold, options.costs]);
  return <div ref={box} className={className} style={style} />;
}
