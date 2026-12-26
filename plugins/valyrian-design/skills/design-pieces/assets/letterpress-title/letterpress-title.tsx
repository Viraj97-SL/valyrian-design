'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './letterpress-title.js';

export type LetterpressTitleProps = {
  /** The words to press. A line break starts a new line. */
  text: string;
  /** One small line under them. Pass '' for none. */
  note?: string;
  /** Colours as #rrggbb. */
  ink?: string; paper?: string; stone?: string;
  /** Heading level of the hidden heading that screen readers hear. */
  level?: 1 | 2 | 3 | 4 | 5 | 6;
  onLight?: (lamp: { x: number; y: number }) => void;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 520px. */
export function LetterpressTitle({ text, note = '', onLight, className, style, ink, paper, stone, level }: LetterpressTitleProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ setText(t: string, n?: string): void; destroy(): void } | null>(null);
  const call = useRef(onLight); call.current = onLight;
  const words = useRef({ text, note }); words.current = { text, note };
  const key = JSON.stringify({ ink, paper, stone, level });
  useEffect(() => {
    const el = box.current!, light = (e: Event) => call.current?.((e as CustomEvent<{ x: number; y: number }>).detail);
    el.addEventListener('letterpress-title:light', light); api.current = mount(el, { ...JSON.parse(key), ...words.current });
    return () => { el.removeEventListener('letterpress-title:light', light); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { api.current?.setText(text, note); }, [text, note]);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
