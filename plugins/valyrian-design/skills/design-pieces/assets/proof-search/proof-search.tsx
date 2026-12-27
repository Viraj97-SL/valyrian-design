'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './proof-search.js';

export type SearchPage = { title: string; href?: string; section?: string; text?: string; keywords?: string };
export type ProofSearchProps = {
  pages: SearchPage[];
  label?: string; placeholder?: string;
  /** Offered when nothing is close. Taken from the pages when left out. */
  sections?: string[];
  /** What is in the field to start with. */
  query?: string;
  /** How many pages to list. */
  limit?: number;
  pencil?: boolean; note?: string;
  /** Return false to stop the browser following the link, for example to use your own router. */
  onChoose?: (page: { title: string; href?: string }) => boolean | void;
  className?: string; style?: CSSProperties;
};

export function ProofSearch({ onChoose, className, style, ...options }: ProofSearchProps) {
  const box = useRef<HTMLDivElement>(null), call = useRef(onChoose); call.current = onChoose;
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, ac = new AbortController();
    el.addEventListener('proof-search:choose', e => { if (call.current?.((e as CustomEvent).detail) === false) e.preventDefault(); }, { signal: ac.signal });
    const s = mount(el, JSON.parse(key));
    return () => { ac.abort(); s.destroy(); };
  }, [key]);
  return <div ref={box} className={className} style={style} />;
}
