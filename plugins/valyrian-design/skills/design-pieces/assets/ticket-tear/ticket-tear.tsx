'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './ticket-tear.js';

export type TicketTearProps = {
  title?: string;
  date?: string;
  time?: string;
  detail?: string;
  price?: string;
  stubTitle?: string;
  number?: string;
  hint?: string;
  stamp?: string;
  onProgress?: (progress: number) => void;
  /** The stub is off: make the booking here. */
  onConfirm?: () => void;
  className?: string;
  style?: CSSProperties;
};

export function TicketTear({ onProgress, onConfirm, className, style, ...options }: TicketTearProps) {
  const host = useRef<HTMLDivElement>(null);
  const heard = useRef({ onProgress, onConfirm });
  heard.current = { onProgress, onConfirm };

  // The words are printed once, so new words make a new, untorn ticket.
  const printed = JSON.stringify(options);
  useEffect(() => {
    const el = host.current!;
    const ticket = mount(el, Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined)));
    const progress = (e: Event) => heard.current.onProgress?.((e as CustomEvent<{ progress: number }>).detail.progress);
    const confirm = () => heard.current.onConfirm?.();
    el.addEventListener('ticket-tear:progress', progress);
    el.addEventListener('ticket-tear:confirm', confirm);
    return () => {
      el.removeEventListener('ticket-tear:progress', progress);
      el.removeEventListener('ticket-tear:confirm', confirm);
      ticket.destroy();
    };
  }, [printed]);

  return <div ref={host} className={className} style={{ height: 520, ...style }} />;
}
