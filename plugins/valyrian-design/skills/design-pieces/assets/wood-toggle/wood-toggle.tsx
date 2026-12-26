'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './wood-toggle.js';

export type WoodToggleItem = { label: string; checked?: boolean };
export type WoodToggleChange = { index: number; label: string; checked: boolean };
export type WoodToggleProps = {
  /** One to four switches. A new `checked` value moves the ball; new labels rebuild the piece. */
  items: WoodToggleItem[];
  /** Name of the group, for screen readers, when there is more than one. */
  label?: string;
  /** Backdrop, felt under the off side, and felt under the on side, as #rrggbb. */
  paper?: string; on?: string; off?: string;
  /** Words for off and on. */
  states?: [string, string];
  showLabels?: boolean;
  /** A small wooden knock when the ball lands. Off unless you ask. */
  sound?: boolean;
  onChange?: (change: WoodToggleChange) => void;
  /** Any CSS colour for the surface round the object. Lettering turns light or dark to suit it. */
  stage?: string;
  /** 'fade' dissolves the picture into the page, so there is no rectangle. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 420px. */
export function WoodToggle({ items, onChange, className, style, ...options }: WoodToggleProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ set(i: number, checked: boolean): void; destroy(): void } | null>(null);
  const calls = useRef({ onChange, items }); calls.current = { onChange, items };
  const key = JSON.stringify([options, items.map(i => i.label)]), state = items.map(i => (i.checked ? 1 : 0)).join('');
  useEffect(() => {
    const el = box.current!, change = (e: Event) => calls.current.onChange?.((e as CustomEvent<WoodToggleChange>).detail);
    el.addEventListener('wood-toggle:change', change); api.current = mount(el, { ...JSON.parse(key)[0], items: calls.current.items });
    return () => { el.removeEventListener('wood-toggle:change', change); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { [...state].forEach((s, i) => api.current?.set(i, s === '1')); }, [state]);
  return <div ref={box} className={className} style={{ height: 420, ...style }} />;
}
