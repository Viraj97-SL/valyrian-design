'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './sounding-line.js';

export type DepthMark = { at: number; title: string; text: string };
export type SoundingLineProps = {
  title?: string; intro?: string;
  /** Metres to the bottom. */
  depth?: number;
  marks?: DepthMark[];
  /** What is said when the lead lands. */
  bottom?: string;
  onDepth?: (detail: { depth: number }) => void;
  className?: string; style?: CSSProperties;
};
type Api = { destroy(): void };

export function SoundingLine({ onDepth, className, style, ...options }: SoundingLineProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const call = useRef(onDepth); call.current = onDepth;
  const latest = useRef(options), key = JSON.stringify(options);
  latest.current = options;
  useEffect(() => {
    const el = host.current!, tell = (e: Event) => call.current?.((e as CustomEvent<{ depth: number }>).detail);
    el.addEventListener('sounding-line:depth', tell);
    api.current = mount(el, latest.current);
    return () => { el.removeEventListener('sounding-line:depth', tell); api.current?.destroy(); api.current = null; };
  }, [key]);
  return <div ref={host} className={className} style={style} />;
}
