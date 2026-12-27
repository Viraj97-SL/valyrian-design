'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './taken-apart.js';

export type PenChapter = { title: string; text: string };
export type TakenApartProps = {
  /** Four chapters, in the order the pen comes apart. */
  chapters?: [PenChapter, PenChapter, PenChapter, PenChapter];
  onChapter?: (detail: { chapter: number }) => void;
  className?: string; style?: CSSProperties;
};
type Api = { destroy(): void };

export function TakenApart({ onChapter, className, style, ...options }: TakenApartProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const call = useRef(onChapter); call.current = onChapter;
  const latest = useRef(options), key = JSON.stringify(options);
  latest.current = options;
  useEffect(() => {
    const el = host.current!, tell = (e: Event) => call.current?.((e as CustomEvent<{ chapter: number }>).detail);
    el.addEventListener('taken-apart:chapter', tell);
    api.current = mount(el, latest.current);
    return () => { el.removeEventListener('taken-apart:chapter', tell); api.current?.destroy(); api.current = null; };
  }, [key]);
  return <div ref={host} className={className} style={style} />;
}
