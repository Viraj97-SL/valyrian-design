'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './stitch-contents.js';

export type StitchContentsProps = {
  /** CSS selector of the article whose headings are listed. */
  article: string;
  headings?: string;
  /** Words a minute used for the reading times. */
  wpm?: number;
  title?: string;
  /** Below this window width it becomes a bar across the top. Make the wrapper sticky there. */
  breakpoint?: number;
  needle?: boolean;
  onSection?: (section: { index: number; id: string; title: string }) => void;
  className?: string; style?: CSSProperties;
};

export function StitchContents({ onSection, className, style, ...options }: StitchContentsProps) {
  const box = useRef<HTMLDivElement>(null), call = useRef(onSection); call.current = onSection;
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, ac = new AbortController();
    el.addEventListener('stitch-contents:section', e => call.current?.((e as CustomEvent).detail), { signal: ac.signal });
    const c = mount(el, JSON.parse(key));
    return () => { ac.abort(); c.destroy(); };
  }, [key]);
  return <div ref={box} className={className} style={style} />;
}
