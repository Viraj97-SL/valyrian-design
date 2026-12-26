'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './sunlit-steps.js';

export type SunlitStepsProps = {
  /** Two to six short names. */
  steps: string[];
  /** The step you are on, from 0. Changing it moves along. */
  current?: number;
  /** Name of the navigation, for screen readers. */
  label: string;
  /** Show Back and Next buttons under the steps. */
  controls?: boolean;
  /** Allow only steps already reached, and the one after. */
  onlyVisited?: boolean;
  /** Words said for each state and on the two buttons. */
  words?: { done?: string; current?: string; ahead?: string; back?: string; next?: string };
  onChange?: (change: { index: number; label: string }) => void;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 520px. On a narrow box the blocks grow narrower. */
export function SunlitSteps({ current = 0, onChange, className, style, ...options }: SunlitStepsProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ go(i: number): void; index: number; destroy(): void } | null>(null);
  const calls = useRef({ onChange, current }); calls.current = { onChange, current };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, change = (e: Event) => calls.current.onChange?.((e as CustomEvent<{ index: number; label: string }>).detail);
    api.current = mount(el, { ...JSON.parse(key), current: calls.current.current }); el.addEventListener('sunlit-steps:change', change);
    return () => { el.removeEventListener('sunlit-steps:change', change); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { if (api.current && api.current.index !== current) api.current.go(current); }, [current]);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
