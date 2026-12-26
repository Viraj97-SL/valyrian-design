'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './marble-bars.js';

export type MarbleDatum = { label: string; value: number };
export type MarblePoint = MarbleDatum & { index: number };
export type MarbleBarsProps = {
  /** Up to ten, zero or more. */
  data: MarbleDatum[];
  /** What is counted, with its unit. Shown under the chart and as the table caption. */
  title: string;
  /** How values read, with {} for the number, such as "{}k" or "£{}". */
  format?: string;
  /** Size of one marble block. Left out, a clean step is chosen. */
  step?: number;
  /** Which bar is cut from the dark marble: 'max', an index or a label. Use -1 for none. */
  highlight?: 'max' | number | string;
  /** Dark marble and backdrop, as hex. */
  accent?: string; stage?: string;
  /** Table headers. */
  labels?: { label?: string; value?: string };
  onFocusBar?: (point: MarblePoint | null) => void;
  onSelect?: (point: MarblePoint) => void;
  /** 'fade' dissolves the picture into the page, so there is no rectangle. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 520px. */
export function MarbleBars({ data, onFocusBar, onSelect, className, style, ...options }: MarbleBarsProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ setData(d: MarbleDatum[]): void; destroy(): void } | null>(null);
  const calls = useRef({ onFocusBar, onSelect }); calls.current = { onFocusBar, onSelect };
  const key = JSON.stringify(options), rows = JSON.stringify(data), shown = useRef('');
  useEffect(() => {
    const el = box.current!, focus = (e: Event) => calls.current.onFocusBar?.((e as CustomEvent<MarblePoint | null>).detail), select = (e: Event) => calls.current.onSelect?.((e as CustomEvent<MarblePoint>).detail);
    el.addEventListener('marble-bars:focus', focus); el.addEventListener('marble-bars:select', select);
    shown.current = rows; api.current = mount(el, { ...JSON.parse(key), data: JSON.parse(rows) });
    return () => { el.removeEventListener('marble-bars:focus', focus); el.removeEventListener('marble-bars:select', select); api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- new rows are handed over below, without a remount
  }, [key]);
  useEffect(() => { if (shown.current !== rows) { shown.current = rows; api.current?.setData(JSON.parse(rows)); } }, [rows]);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
