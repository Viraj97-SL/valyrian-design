'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './judge-two.js';

export type JudgeItem = { id: string; prompt?: string; answers: [{ model: string; text: string }, { model: string; text: string }] };
export type Verdict = { item: string; at: string; rater: string; verdict: 'a' | 'b' | 'same' | 'poor'; winner: string | null; a: string; b: string; reasons: string[]; note: string; afterReveal: boolean };
export type JudgeTwoProps = {
  /** Each item holds two answers in markdown. The component shuffles the sides. */
  items: JudgeItem[];
  onVerdict?: (verdict: Verdict) => void;
  reasons?: string[];
  rater?: string;
  /** Keeps verdicts in this browser under this name. */
  storageKey?: string;
  stage?: string;
  className?: string; style?: CSSProperties;
};

export function JudgeTwo({ items, onVerdict, className, style, ...rest }: JudgeTwoProps) {
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(onVerdict); latest.current = onVerdict;
  const look = JSON.stringify({ items, ...rest });
  useEffect(() => {
    const api = mount(box.current!, { ...JSON.parse(look), onVerdict: (v: Verdict) => latest.current?.(v) });
    return () => api.destroy();
  }, [look]);
  return <div ref={box} className={className} style={{ display: 'grid', minHeight: 560, ...style }} />;
}
