'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './card-counter.js';

/** As a payment provider's field reports it. */
export type FieldEvent = { empty?: boolean; complete?: boolean; brand?: string; error?: { message: string } };
export type CardCounterProps = {
  /** Use 'none' on a real site, beside the provider's hosted fields. Demo boxes take test numbers only. */
  fields?: 'demo' | 'none';
  /** The latest change event from the provider's field. */
  event?: FieldEvent;
  id?: string; legend?: string; cardLabel?: string; disabled?: boolean; readonly?: boolean;
  className?: string; style?: CSSProperties;
};

/** For a form that must work before any script runs, put html(options) from the module in your server's page. */
export function CardCounter({ event, className, style, ...options }: CardCounterProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ handle(e: FieldEvent): void } | null>(null);
  const words = JSON.stringify(options);
  useEffect(() => {
    const node = host.current!, off = new AbortController();
    const piece = mount(node, { ...options });
    api.current = piece;
    return () => { off.abort(); piece.destroy(); };
  }, [words]);
  useEffect(() => { if (event) api.current?.handle(event); }, [event, words]);
  return <div key={words} ref={host} className={className} style={style} />;
}
