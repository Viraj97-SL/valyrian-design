'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './calibration.js';

export type CalibrationData = {
  /** 1 when the answer was right, 0 otherwise. */
  labels: (0 | 1)[];
  /** The model's own confidence in each answer, 0 to 1. */
  probs: number[];
  words?: { item?: string; right?: string };
  kicker?: string; note?: string;
};
export type CalibrationProps = {
  /** Undefined or null shows the loading state. */
  data?: CalibrationData | null;
  theme?: 'auto' | 'light' | 'dark';
  /** false: no material, just the chart on the page's own background, re-inked to 4.5:1. */
  frame?: boolean;
  /** That background, when it cannot be read from the page (a picture or gradient). */
  background?: string;
  /** Shows the error state with this message. */
  error?: string;
  bins?: 5 | 10 | 20;
  className?: string; style?: CSSProperties;
};

export function Calibration({ className, style, ...options }: CalibrationProps) {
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
  }, [options.data, options.theme, options.frame, options.background, options.error, options.bins]);
  return <div ref={box} className={className} style={style} />;
}
