'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
// @ts-ignore plain ES module, no types needed
import { mount } from './zip-reveal.js';

export type ZipRevealProps = {
  /** What lies behind the cloth. Keep it narrow: about two thirds of the zip's length shows. */
  children: ReactNode;
  /** Open or shut. Left out, the zip keeps its own state and starts shut. */
  open?: boolean;
  onChange?: (open: boolean) => void;
  /** Cloth, lining, metal and wall, as #rrggbb. */
  cloth?: string; lining?: string; metal?: string; wall?: string;
  /** Names of the slider button. */
  labels?: { open?: string; close?: string };
  className?: string; style?: CSSProperties;
};
type Api = { open: boolean; slot: HTMLElement; toggle(to?: boolean): void; destroy(): void };

/** Fills the box it is given; the default height is 520px. */
export function ZipReveal({ children, open, onChange, cloth, lining, metal, wall, labels, className, style }: ZipRevealProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null), call = useRef(onChange), [slot, setSlot] = useState<HTMLElement | null>(null); call.current = onChange;
  const look = JSON.stringify({ cloth, lining, metal, wall, labels });
  useEffect(() => {
    const el = box.current!, change = (e: Event) => call.current?.((e as CustomEvent<{ open: boolean }>).detail.open); el.addEventListener('zip-reveal:change', change);
    api.current = mount(el, { ...JSON.parse(look), open: !!open, content: null }) as Api; setSlot(api.current.slot);
    return () => { el.removeEventListener('zip-reveal:change', change); setSlot(null); api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open is handed over below, without a remount
  }, [look]);
  useEffect(() => { if (open != null && api.current && api.current.open !== open) api.current.toggle(open); }, [open]);
  return <><div ref={box} className={className} style={{ height: 520, ...style }} />{slot && createPortal(children, slot)}</>;
}
