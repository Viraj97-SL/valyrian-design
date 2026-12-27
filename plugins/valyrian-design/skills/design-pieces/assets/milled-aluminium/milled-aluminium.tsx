'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
// @ts-ignore plain ES module, no types needed
import { mount } from './milled-aluminium.js';

export type MilledAluminiumCell = {
  id?: string;
  /** 1 (small) to 4 (most important). */
  weight?: number;
  heading?: string;
  text?: string;
  /** A large figure above the heading. */
  number?: string | number;
  metal?: 'silver' | 'graphite' | 'amber';
  /** A live instrument set into the tile. `interactive` lets people move a dial or row of pegs. */
  instrument?: {
    type: 'dial' | 'switch' | 'pegs' | 'chart' | 'list' | 'button';
    label?: string;
    value?: number;
    count?: number;
    data?: number[];
    items?: string[];
    interactive?: boolean;
  };
  picture?: string;
  alt?: string;
  /** Makes the cell a link. */
  href?: string;
  /** Makes the cell a button. */
  action?: boolean;
  /** Your own element inside the cell. */
  children?: ReactNode;
};
export type MilledAluminiumProps = {
  /** 1 to 12, in reading order. Size follows `weight`. */
  cells: MilledAluminiumCell[];
  /** Name of the list, for screen readers. */
  label: string;
  /** Any CSS colour round the piece, met exactly on screen. */
  stage?: string;
  /** 'fade' dissolves the picture into the page. */
  edge?: 'fade';
  onSelect?: (cell: { index: number; id?: string }) => void;
  onChange?: (change: { index: number; id?: string; value: number }) => void;
  className?: string;
  style?: CSSProperties;
};

/** As wide as its box; it sets its own height from the words and the width. */
export function MilledAluminium({ cells, onSelect, onChange, className, style, ...options }: MilledAluminiumProps) {
  const box = useRef<HTMLDivElement>(null);
  const calls = useRef({ onSelect, onChange });
  calls.current = { onSelect, onChange };
  const [hosts, setHosts] = useState<(HTMLDivElement | null)[]>([]);
  const api = useRef<{ setValue(i: number, v: number): void; destroy(): void } | null>(null);
  const latest = useRef(cells);
  latest.current = cells;
  // children and callbacks may be new on every render; only what is drawn remounts the piece
  const key = JSON.stringify({ ...options, cells: cells.map(({ children, instrument, ...c }) => ({ ...c, instrument: instrument && { ...instrument, value: undefined }, child: !!children })) });

  useEffect(() => {
    const el = box.current!;
    const slots = latest.current.map((c) => (c.children ? document.createElement('div') : null));
    const select = (e: Event) => calls.current.onSelect?.((e as CustomEvent<{ index: number; id?: string }>).detail);
    el.addEventListener('milled-aluminium:select', select);
    const change = (e: Event) => calls.current.onChange?.((e as CustomEvent<{ index: number; id?: string; value: number }>).detail);
    el.addEventListener('milled-aluminium:change', change);
    const parsed = JSON.parse(key);
    const piece = (api.current = mount(el, {
      ...parsed,
      cells: parsed.cells.map((c: Record<string, unknown>, i: number) => ({ ...c, child: slots[i] ?? undefined, instrument: c.instrument && { ...(c.instrument as object), value: latest.current[i]?.instrument?.value, onChange: (c.instrument as { interactive?: boolean }).interactive ? () => {} : undefined } })),
    }));
    setHosts(slots);
    return () => {
      el.removeEventListener('milled-aluminium:select', select);
      el.removeEventListener('milled-aluminium:change', change);
      piece!.destroy();
      api.current = null;
      setHosts([]);
    };
  }, [key]);

  // a new value moves the instrument where it is, without building the panel again
  const values = cells.map((c) => c.instrument?.value);
  useEffect(() => {
    values.forEach((v, i) => { if (v !== undefined) api.current?.setValue(i, v); });
  }, [values.join()]);

  return (
    <>
      <div ref={box} className={className} style={style} />
      {hosts.map((host, i) => (host ? createPortal(cells[i]?.children, host, String(i)) : null))}
    </>
  );
}
