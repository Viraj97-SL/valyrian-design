'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './terrazzo-tabs.js';

export type TerrazzoTab = {
  label: string;
  /** Your own key, handed back in onChange. */
  id?: string;
  /** Id of the tabpanel this tab shows. The piece hides the others. */
  panel?: string;
  /** Give every item an href to get page navigation in place of tabs. */
  href?: string;
};
export type TerrazzoTabsProps = {
  /** Two to six. */
  items: (string | TerrazzoTab)[];
  /** Name of the control, for screen readers. */
  label: string;
  /** The chosen tab. Changing it moves the plate. */
  selected?: number;
  /** 48px high on a clear background, as wide as its words. */
  compact?: boolean;
  /** Backdrop of the large version: any CSS colour, met exactly on screen. */
  stage?: string;
  onChange?: (change: { index: number; label: string; id?: string }) => void;
  /** 'fade' dissolves the picture into the page, so there is no rectangle. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
};

/** The large version fills the box it is given; the default height is 360px. */
export function TerrazzoTabs({ items, selected = 0, onChange, className, style, ...options }: TerrazzoTabsProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ select(i: number): void; destroy(): void } | null>(null);
  const calls = useRef({ onChange, selected }); calls.current = { onChange, selected };
  const key = JSON.stringify({ ...options, items });
  useEffect(() => {
    const el = box.current!, change = (e: Event) => calls.current.onChange?.((e as CustomEvent<{ index: number; label: string; id?: string }>).detail);
    el.addEventListener('terrazzo-tabs:change', change); api.current = mount(el, { ...JSON.parse(key), selected: calls.current.selected });
    return () => { el.removeEventListener('terrazzo-tabs:change', change); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { api.current?.select(selected); }, [selected]);
  return <div ref={box} className={className} style={options.compact ? style : { height: 360, ...style }} />;
}
