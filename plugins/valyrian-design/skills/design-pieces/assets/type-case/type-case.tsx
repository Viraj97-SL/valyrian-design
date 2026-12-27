'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
// @ts-ignore plain ES module, no types needed
import { mount } from './type-case.js';

export type TypeCaseCell = {
  id?: string;
  /** 1 (small) to 4 (most important). */
  weight?: number;
  heading?: string;
  text?: string;
  /** A large figure above the heading. */
  number?: string | number;
  /** sorts, figures, stick, rules, brayer, tin, quoins, or the address of your own picture. */
  picture?: 'sorts' | 'figures' | 'stick' | 'rules' | 'brayer' | 'tin' | 'quoins' | (string & {});
  /** What the picture shows, if it says something the words do not. */
  alt?: string;
  /** Makes the cell a link. */
  href?: string;
  /** Makes the cell a button. */
  action?: boolean;
  /** Your own element inside the cell. */
  children?: ReactNode;
};
export type TypeCaseProps = {
  /** 1 to 12, in reading order. Size follows `weight`. */
  cells: TypeCaseCell[];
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
export function TypeCase({ cells, onSelect, className, style, ...options }: TypeCaseProps) {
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
    el.addEventListener('type-case:select', select);
    const parsed = JSON.parse(key);
    const piece = mount(el, {
      ...parsed,
      cells: parsed.cells.map((c: Record<string, unknown>, i: number) => ({ ...c, child: slots[i] ?? undefined })),
    });
    setHosts(slots);
    return () => {
      el.removeEventListener('type-case:select', select);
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
