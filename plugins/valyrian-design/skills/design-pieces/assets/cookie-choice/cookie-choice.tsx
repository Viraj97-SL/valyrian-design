'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './cookie-choice.js';

export type CookieAnswer = 'all' | 'necessary';
export type CookieChoiceProps = {
  /** Save the answer here, and load anything optional only after 'all'. The piece itself stores nothing. */
  onChoose?: (choice: CookieAnswer) => void | Promise<unknown>;
  title?: string; text?: string; acceptLabel?: string; rejectLabel?: string;
  details?: { name: string; purpose: string; optional?: boolean }[];
  detailsLabel?: string; necessaryNote?: string; optionalNote?: string;
  link?: { href: string; text?: string };
  doneAll?: string; doneNecessary?: string; busyLabel?: string; errorLabel?: string;
  /** Sit in the bottom corner of the window. */
  fixed?: boolean;
  /** Any CSS colour behind the slip when it is not fixed. */
  stage?: string;
  className?: string; style?: CSSProperties;
};
type Api = { open(): void; close(): void; update(o: object): void; destroy(): void };

/** Render it only when you have no saved answer. */
export function CookieChoice({ onChoose, className, style, ...options }: CookieChoiceProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const call = useRef(onChoose); call.current = onChoose;
  const first = useRef(options), key = JSON.stringify(options);
  useEffect(() => {
    api.current = mount(host.current!, { ...first.current, onChoose: (c: CookieAnswer) => call.current?.(c) });
    return () => { api.current?.destroy(); api.current = null; };
  }, []);
  useEffect(() => { api.current?.update(JSON.parse(key)); }, [key]);
  return <div ref={host} className={className} style={style} />;
}
