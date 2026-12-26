'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './rune-dial.js';

export interface RuneDialApi {
  readonly code: string; readonly state: 'closed' | 'wrong' | 'opening' | 'open' | 'closing'; readonly input: HTMLInputElement;
  setCode(code: string): void; submit(): Promise<void>; close(): void; reset(): void; destroy(): void;
}
export interface RuneDialProps {
  /** Decide if the code is right. Ask your server; never ship the answer in the page. */
  verify?: (code: string) => boolean | Promise<boolean>;
  /** For demos only: the answer, in plain sight. */
  code?: string;
  /** Rings that turn, 2 to 4. */
  digits?: 2 | 3 | 4;
  label?: string; openLabel?: string;
  /** Form field name. */
  name?: string;
  /** Colour of the light as hex. */
  light?: string;
  /** Try the code by itself once every ring is set. Default true. */
  autoTry?: boolean;
  sound?: boolean;
  onInput?: (code: string) => void; onOpen?: (code: string) => void; onError?: () => void; onClose?: () => void;
  className?: string; style?: CSSProperties;
}

/** Needs a parent with a size: it fills the box it is given. */
export function RuneDial({ verify, onInput, onOpen, onError, onClose, className, style, ...options }: RuneDialProps) {
  const host = useRef<HTMLDivElement>(null);
  const calls = useRef({ verify, onInput, onOpen, onError, onClose }); calls.current = { verify, onInput, onOpen, onError, onClose };
  const key = JSON.stringify(options), asks = !!verify;
  useEffect(() => {
    const el = host.current!, dial: RuneDialApi = mount(el, { ...options, ...(asks ? { verify: (c: string) => calls.current.verify!(c) } : {}) });
    const code = (e: Event) => (e as CustomEvent<{ code: string }>).detail.code, ac = new AbortController(), on = (n: string, f: (e: Event) => void) => el.addEventListener(`rune-dial:${n}`, f, { signal: ac.signal });
    on('input', (e) => calls.current.onInput?.(code(e))); on('open', (e) => calls.current.onOpen?.(code(e))); on('error', () => calls.current.onError?.()); on('close', () => calls.current.onClose?.());
    return () => { ac.abort(); dial.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, asks]);
  return <div ref={host} className={className} style={{ position: 'relative', width: '100%', height: '100%', ...style }} />;
}
