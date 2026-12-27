'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './fold-menu.js';

export type FoldLink = { label: string; href: string };
export type FoldSection = { label: string; note?: string; links: FoldLink[] };
export type FoldMenuProps = {
  /** Three to seven sections. Lists may be of different lengths. */
  sections: FoldSection[];
  brand?: string; brandNote?: string;
  /** href of the page being shown. */
  current?: string;
  label?: string; menuLabel?: string; closeLabel?: string;
  /** Colour of the bar and of the surface under the sheet. */
  ground?: string;
  /** Start unfolded: true, or the index of a section. */
  open?: boolean | number;
  /** Return false to stop the browser following the link, for example to use your own router. */
  onChoose?: (link: FoldLink) => boolean | void;
  className?: string; style?: CSSProperties;
};

export function FoldMenu({ onChoose, className, style, ...options }: FoldMenuProps) {
  const box = useRef<HTMLDivElement>(null), call = useRef(onChoose); call.current = onChoose;
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, ac = new AbortController();
    el.addEventListener('fold-menu:choose', e => { if (call.current?.((e as CustomEvent).detail) === false) e.preventDefault(); }, { signal: ac.signal });
    const menu = mount(el, JSON.parse(key));
    return () => { ac.abort(); menu.destroy(); };
  }, [key]);
  return <div ref={box} className={className} style={style} />;
}
