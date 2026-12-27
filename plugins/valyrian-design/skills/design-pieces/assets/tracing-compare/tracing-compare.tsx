'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './tracing-compare.js';

export type TracingRow = { label: string; a: string; b: string };
export type TracingCompareProps = {
  title?: string;
  /** The two options being compared. */
  names: [string, string];
  rows: TracingRow[];
  labels?: { apart?: string; together?: string; slider?: string; same?: string; table?: string };
  /** Any CSS colour for the room round the light table. Read when the piece is made. */
  stage?: string;
  onChange?: (together: boolean) => void;
  className?: string; style?: CSSProperties;
};
type Api = { set(t: number): void; update(o: object): void; destroy(): void };

export function TracingCompare({ onChange, className, style, ...options }: TracingCompareProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const call = useRef(onChange); call.current = onChange;
  const first = useRef(options), key = JSON.stringify(options);
  useEffect(() => {
    const el = host.current!, tell = (e: Event) => call.current?.((e as CustomEvent<{ together: boolean }>).detail.together);
    el.addEventListener('tracing-compare:change', tell); api.current = mount(el, first.current);
    return () => { el.removeEventListener('tracing-compare:change', tell); api.current?.destroy(); api.current = null; };
  }, []);
  useEffect(() => { api.current?.update(JSON.parse(key)); }, [key]);
  return <div ref={host} className={className} style={style} />;
}
