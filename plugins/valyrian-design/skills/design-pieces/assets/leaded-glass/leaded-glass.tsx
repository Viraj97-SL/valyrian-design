'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
// @ts-ignore plain ES module, no types needed
import { mount } from './leaded-glass.js';

export type LeadedGlassCell = {
  id?: string;
  /** 1 (small) to 4 (most important). */
  weight?: number;
  heading?: string;
  text?: string;
  /** A large figure above the heading. */
  number?: string | number;
  /** Your own picture, set above the label. */
  picture?: string;
  alt?: string;
  /** Makes the cell a link. */
  href?: string;
  /** Makes the cell a button. */
  action?: boolean;
  /** Your own element inside the cell. */
  children?: ReactNode;
};
export type LeadedGlassProps = {
  /** 1 to 12, in reading order. Size follows `weight`. */
  cells: LeadedGlassCell[];
  /** Name of the list, for screen readers. */
  label: string;
  /** Any CSS colour round the piece, met exactly on screen. */
  stage?: string;
  /** 'fade' dissolves the picture into the page. */
  edge?: 'fade';
  onSelect?: (cell: { index: number; id?: string }) => void;
  className?: string;
  style?: CSSProperties;
};

/** As wide as its box; it sets its own height from the words and the width. */
export function LeadedGlass({ cells, onSelect, className, style, ...options }: LeadedGlassProps) {
  const box = useRef<HTMLDivElement>(null);
  const calls = useRef({ onSelect });
  calls.current = { onSelect };
  const [hosts, setHosts] = useState<(HTMLDivElement | null)[]>([]);
  const latest = useRef(cells);
  latest.current = cells;
  // children and callbacks may be new on every render; only what is drawn remounts the piece
  const key = JSON.stringify({ ...options, cells: cells.map(({ children, ...c }) => ({ ...c, child: !!children })) });

  useEffect(() => {
    const el = box.current!;
    const slots = latest.current.map((c) => (c.children ? document.createElement('div') : null));
    const select = (e: Event) => calls.current.onSelect?.((e as CustomEvent<{ index: number; id?: string }>).detail);
    el.addEventListener('leaded-glass:select', select);
    const parsed = JSON.parse(key);
    const piece = mount(el, {
      ...parsed,
      cells: parsed.cells.map((c: Record<string, unknown>, i: number) => ({ ...c, child: slots[i] ?? undefined })),
    });
    setHosts(slots);
    return () => {
      el.removeEventListener('leaded-glass:select', select);
      piece.destroy();
      setHosts([]);
    };
  }, [key]);

  return (
    <>
      <div ref={box} className={className} style={style} />
      {hosts.map((host, i) => (host ? createPortal(cells[i]?.children, host, String(i)) : null))}
    </>
  );
}
