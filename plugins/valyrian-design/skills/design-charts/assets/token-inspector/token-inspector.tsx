'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './token-inspector.js';

export type TokenInspectorData = {
  tokens: { text: string; p: number; alternatives?: { text: string; p: number }[] }[];
  /** weights[i][j] is how much token i looked at token j. */
  heads?: { name: string; weights: number[][] }[];
  prompt?: string;
  kicker?: string; note?: string;
};
export type TokenInspectorProps = {
  /** Undefined or null shows the loading state. */
  data?: TokenInspectorData | null;
  theme?: 'auto' | 'light' | 'dark';
  /** false: no material, just the chart on the page's own background, re-inked to 4.5:1. */
  frame?: boolean;
  /** That background, when it cannot be read from the page (a picture or gradient). */
  background?: string;
  /** Shows the error state with this message. */
  error?: string;
  selected?: number;
  head?: string;
  className?: string; style?: CSSProperties;
};

export function TokenInspector({ className, style, ...options }: TokenInspectorProps) {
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
  }, [options.data, options.theme, options.frame, options.background, options.error, options.selected, options.head]);
  return <div ref={box} className={className} style={style} />;
}
