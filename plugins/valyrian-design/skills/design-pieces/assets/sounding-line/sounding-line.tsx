'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './sounding-line.js';

export type SoundingMark = { at: number; title: string; text: string; picture?: string; side?: 'left' | 'right' };
export type SoundingPictures = Partial<Record<'start' | 'end' | 'side' | 'weight' | 'cord' | 'dust' | 'specks' | 'still', string | null>>;
export type SoundingLineProps = {
  title?: string; intro?: string;
  unit?: string; from?: number; to?: number;
  /** Units of the measure that the window shows at once. */
  span?: number;
  decimals?: number; direction?: 'down' | 'up';
  marks?: SoundingMark[];
  /** What is said on arrival. */
  bottom?: string;
  pictures?: SoundingPictures;
  /** Ground colour by share of the way, as [share, [r, g, b]]. White lettering must read on each. */
  colours?: [number, [number, number, number]][];
  onValue?: (detail: { value: number; unit: string }) => void;
  className?: string; style?: CSSProperties;
};
type Api = { destroy(): void };

export function SoundingLine({ onValue, className, style, ...options }: SoundingLineProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const call = useRef(onValue); call.current = onValue;
  const latest = useRef(options), key = JSON.stringify(options);
  latest.current = options;
  useEffect(() => {
    const el = host.current!, tell = (e: Event) => call.current?.((e as CustomEvent<{ value: number; unit: string }>).detail);
    el.addEventListener('sounding-line:value', tell);
    api.current = mount(el, latest.current);
    return () => { el.removeEventListener('sounding-line:value', tell); api.current?.destroy(); api.current = null; };
  }, [key]);
  return <div ref={host} className={className} style={style} />;
}
