'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './drawer-nav.js';

export type DrawerLink = { label: string; href: string };
export type DrawerSection = { label: string; links: DrawerLink[] };
export type DrawerNavProps = {
  /** Up to 6 sections with up to 9 links each. */
  sections: DrawerSection[];
  /** href of the page being shown. Its card stands a little higher and is underlined. */
  current?: string;
  /** One drawer for a narrow place: it holds the sections first, then the links of the one you choose. */
  compact?: boolean;
  menuLabel?: string; backLabel?: string;
  /** Accessible name of the navigation. */
  label?: string;
  /** Table colour as #rrggbb, or 'none' to let the page show behind the cabinet. */
  table?: string;
  /** Paper colours, one to a section. */
  papers?: string[];
  onOpen?: (section: { index: number; label: string }) => void;
  onClose?: () => void;
  /** Return false to stop the browser following the link, for example to use your own router. */
  onChoose?: (link: { href: string; label: string }) => boolean | void;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 560px. Leave room below the cabinet for an open drawer. */
export function DrawerNav({ onOpen, onClose, onChoose, className, style, ...options }: DrawerNavProps) {
  const box = useRef<HTMLDivElement>(null), call = useRef({ onOpen, onClose, onChoose }); call.current = { onOpen, onClose, onChoose };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, ac = new AbortController(), on = (name: string, f: (e: CustomEvent) => void) => el.addEventListener(name, f as EventListener, { signal: ac.signal });
    on('drawer-nav:open', e => call.current.onOpen?.(e.detail)); on('drawer-nav:close', () => call.current.onClose?.()); on('drawer-nav:choose', e => { if (call.current.onChoose?.(e.detail) === false) e.preventDefault(); });
    const nav = mount(el, JSON.parse(key)); return () => { ac.abort(); nav.destroy(); };
  }, [key]);
  return <div ref={box} className={className} style={{ height: 560, ...style }} />;
}
