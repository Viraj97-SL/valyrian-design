'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './guest-pages.js';

export interface Letter {
  quote: string;
  name: string;
  /** 'yyyy-mm-dd', or the words to print. */
  date: string;
  /** Where the words came from: 'Email', 'Visitor book'. */
  source: string;
  role?: string;
  href?: string;
}
export interface GuestPagesProps {
  /** An empty list shows the honest empty book. */
  letters: Letter[];
  label?: string;
  locale?: string;
  /** A link offered when there are no letters. */
  write?: { href: string; label: string };
  /** previous, next, source, one, two, emptyTitle, emptyText. */
  words?: Record<string, string>;
  onTurn?: (index: number) => void;
  className?: string; style?: CSSProperties;
}

export function GuestPages({ onTurn, className, style, ...options }: GuestPagesProps) {
  const host = useRef<HTMLDivElement>(null), call = useRef(onTurn); call.current = onTurn;
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = host.current!, turned = (e: Event) => call.current?.((e as CustomEvent<{ index: number }>).detail.index);
    el.addEventListener('guest-pages:turn', turned);
    const inner = document.createElement('div'); el.append(inner);
    const api = mount(inner, options);
    return () => { el.removeEventListener('guest-pages:turn', turned); api.destroy(); inner.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return <div ref={host} className={className} style={style} />;
}
