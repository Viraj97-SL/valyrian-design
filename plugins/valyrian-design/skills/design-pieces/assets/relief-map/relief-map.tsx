'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './relief-map.js';

export type Place = { name: string; /** 0 to 1 from the left of the relief */ x: number; /** 0 to 1 from the top */ y: number; note?: string; status?: string; href?: string };
export type ReliefMapProps = {
  places: Place[];
  /** Your own relief, made with make-relief.py. The sample island when left out. */
  image?: string; ratio?: number;
  title?: string; lede?: string; alt?: string;
  selected?: number;
  onChoose?: (place: { index: number; name: string; href?: string }) => void;
  className?: string; style?: CSSProperties;
};

export function ReliefMap({ onChoose, className, style, ...options }: ReliefMapProps) {
  const box = useRef<HTMLDivElement>(null), call = useRef(onChoose); call.current = onChoose;
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, ac = new AbortController();
    el.addEventListener('relief-map:choose', e => call.current?.((e as CustomEvent).detail), { signal: ac.signal });
    const m = mount(el, JSON.parse(key));
    return () => { ac.abort(); m.destroy(); };
  }, [key]);
  return <div ref={box} className={className} style={style} />;
}
