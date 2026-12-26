'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './enamel-line.js';

export type EnamelDatum = { label: string; value: number };
export type EnamelPoint = EnamelDatum & { index: number };
export type EnamelLineProps = {
  /** Two to twelve points, zero or more. */
  data: EnamelDatum[];
  /** What is counted. Shown under the plate and as the table caption. */
  title: string;
  /** How values read, with {} for the number, such as "{}k" or "£{}". */
  format?: string;
  /** Distance between scale lines. Left out, a clean step is chosen. */
  step?: number;
  /** Where the ball rests first: 'max', 'last' or an index. */
  selected?: 'max' | 'last' | number;
  /** Enamel above and below the line, and the table, as #rrggbb. */
  top?: string; low?: string; table?: string;
  /** Table headers. */
  labels?: { label?: string; value?: string };
  /** The ball was sent to another point. */
  onChange?: (point: EnamelPoint) => void;
  /** A point was clicked, tapped or confirmed with Enter. */
  onSelect?: (point: EnamelPoint) => void;
  /** Any CSS colour for the surface round the object. Lettering turns light or dark to suit it. */
  stage?: string;
  /** 'fade' dissolves the picture into the page, so there is no rectangle. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 520px. */
export function EnamelLine({ data, onChange, onSelect, className, style, ...options }: EnamelLineProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ setData(d: EnamelDatum[]): void; destroy(): void } | null>(null);
  const calls = useRef({ onChange, onSelect }); calls.current = { onChange, onSelect };
  const key = JSON.stringify(options), rows = JSON.stringify(data), shown = useRef('');
  useEffect(() => {
    const el = box.current!, change = (e: Event) => calls.current.onChange?.((e as CustomEvent<EnamelPoint>).detail), select = (e: Event) => calls.current.onSelect?.((e as CustomEvent<EnamelPoint>).detail);
    el.addEventListener('enamel-line:change', change); el.addEventListener('enamel-line:select', select);
    shown.current = rows; api.current = mount(el, { ...JSON.parse(key), data: JSON.parse(rows) });
    return () => { el.removeEventListener('enamel-line:change', change); el.removeEventListener('enamel-line:select', select); api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- new rows are handed over below, without a remount
  }, [key]);
  useEffect(() => { if (shown.current !== rows) { shown.current = rows; api.current?.setData(JSON.parse(rows)); } }, [rows]);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
