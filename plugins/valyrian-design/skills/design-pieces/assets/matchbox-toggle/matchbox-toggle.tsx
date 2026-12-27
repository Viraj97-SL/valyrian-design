'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './matchbox-toggle.js';

export type MatchboxToggleProps = {
  /** Printed on the sleeve. */
  title?: string;
  subtitle?: string;
  /** On the card in the tray. Keep it to a sentence or two. */
  message?: string;
  footer?: string;
  /** Said after "Open" and "Close". */
  label?: string;
  /** Controlled state. Leave out to let the box keep its own. */
  open?: boolean;
  onChange?: (open: boolean) => void;
  className?: string; style?: CSSProperties;
};

type Box = { open(): void; close(): void; isOpen: boolean; update(o: object): void; destroy(): void };

/** Fills the box it is given; the default height is 520px. */
export function MatchboxToggle({ open, onChange, className, style, ...text }: MatchboxToggleProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<Box | null>(null);
  const call = useRef(onChange); call.current = onChange;
  const given = Object.fromEntries(Object.entries(text).filter(([, v]) => v !== undefined));
  const first = useRef({ open: open ?? false, ...given }), key = JSON.stringify(given);
  useEffect(() => {
    const el = host.current!, change = (e: Event) => call.current?.((e as CustomEvent<{ open: boolean }>).detail.open);
    el.addEventListener('matchbox-toggle:change', change); api.current = mount(el, first.current);
    return () => { el.removeEventListener('matchbox-toggle:change', change); api.current?.destroy(); api.current = null; };
  }, []);
  useEffect(() => { api.current?.update(JSON.parse(key)); }, [key]);
  useEffect(() => { if (open !== undefined && api.current && api.current.isOpen !== open) open ? api.current.open() : api.current.close(); }, [open]);
  return <div ref={host} className={className} style={{ height: 520, ...style }} />;
}
