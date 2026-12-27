'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './travelling-print.js';

export type Print = { id: string; title: string; text: string; picture: string };
export type TravellingPrintProps = {
  prints?: Print[];
  onChange?: (detail: { id: string | null }) => void;
  className?: string; style?: CSSProperties;
};
type Api = { destroy(): void };

export function TravellingPrint({ onChange, className, style, ...options }: TravellingPrintProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const call = useRef(onChange); call.current = onChange;
  const latest = useRef(options), key = JSON.stringify(options);
  latest.current = options;
  useEffect(() => {
    const el = host.current!, tell = (e: Event) => call.current?.((e as CustomEvent<{ id: string | null }>).detail);
    el.addEventListener('travelling-print:change', tell);
    api.current = mount(el, latest.current);
    return () => { el.removeEventListener('travelling-print:change', tell); api.current?.destroy(); api.current = null; };
  }, [key]);
  return <div ref={host} className={className} style={style} />;
}
