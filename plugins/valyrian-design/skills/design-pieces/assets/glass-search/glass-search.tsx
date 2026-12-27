'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './glass-search.js';

export type GlassItem = { label: string; note?: string };
export type GlassSearchProps = {
  /** What can be found. The note is shown at the right of its strip. */
  items: GlassItem[];
  /** Accessible name, and the placeholder unless one is given. */
  label: string;
  placeholder?: string; defaultValue?: string;
  /** Most strips shown at once, up to 5. */
  limit?: number;
  /** The print under the glass, and the two small captions below it (null for none). Light pictures work best. */
  image?: string; caption?: [string, string] | null;
  /** Shown when nothing matches. */
  empty?: string;
  /** Your own matching, for example on results you already have. */
  filter?: (items: GlassItem[], query: string) => GlassItem[];
  onInput?: (value: string) => void;
  onSelect?: (item: GlassItem & { index: number }) => void;
  /** Enter with no suggestion chosen. */
  onSubmit?: (value: string) => void;
  /** Any CSS colour for the sheet the print is mounted on, met exactly on screen. */
  stage?: string;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 560px. */
export function GlassSearch({ items, filter, defaultValue, onInput, onSelect, onSubmit, className, style, ...options }: GlassSearchProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ setItems(i: GlassItem[]): void; destroy(): void } | null>(null);
  const calls = useRef({ onInput, onSelect, onSubmit, filter, items, defaultValue }); calls.current = { onInput, onSelect, onSubmit, filter, items, defaultValue };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, c = calls;
    const input = (e: Event) => c.current.onInput?.((e as CustomEvent<{ value: string }>).detail.value), select = (e: Event) => c.current.onSelect?.((e as CustomEvent<GlassItem & { index: number }>).detail), submit = (e: Event) => c.current.onSubmit?.((e as CustomEvent<{ value: string }>).detail.value);
    el.addEventListener('glass-search:input', input); el.addEventListener('glass-search:select', select); el.addEventListener('glass-search:submit', submit);
    api.current = mount(el, { ...JSON.parse(key), items: c.current.items, value: c.current.defaultValue ?? '', filter: c.current.filter ? (i: GlassItem[], q: string) => c.current.filter!(i, q) : null });
    return () => { el.removeEventListener('glass-search:input', input); el.removeEventListener('glass-search:select', select); el.removeEventListener('glass-search:submit', submit); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { api.current?.setItems(items); }, [items]);
  return <div ref={box} className={className} style={{ height: 560, ...style }} />;
}
