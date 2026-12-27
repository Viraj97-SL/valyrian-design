'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './slide-drawer.js';

export type SlideDrawerItem = { src: string; large?: string; alt?: string; caption?: string; group?: string; width?: number; height?: number };
export type SlideDrawerProps = {
  /** Pictures in order. `group` names the dividers. */
  items: (SlideDrawerItem | string)[];
  /** Lettered on the drawer's label. */
  title?: string;
  /** Slide to hold at first, counted from 0. */
  start?: number;
  /** How much brighter the held picture is shown; 1 for none. */
  light?: number;
  /** Any CSS colour in place of the window. */
  stage?: string;
  onSelect?: (e: { index: number; item: SlideDrawerItem }) => void;
  onOpen?: (e: { index: number; item: SlideDrawerItem }) => void;
  className?: string; style?: CSSProperties;
};

export function SlideDrawer({ items, title, start, light, stage, onSelect, onOpen, className, style }: SlideDrawerProps) {
  const box = useRef<HTMLDivElement>(null);
  const calls = useRef({ onSelect, onOpen }); calls.current = { onSelect, onOpen };
  const rows = JSON.stringify(items);
  useEffect(() => {
    const api = mount(box.current!, {
      items: JSON.parse(rows), title, start, light, stage,
      onSelect: (e: { index: number; item: SlideDrawerItem }) => calls.current.onSelect?.(e),
      onOpen: (e: { index: number; item: SlideDrawerItem }) => calls.current.onOpen?.(e),
    });
    return () => api.destroy();
  }, [rows, title, start, light, stage]);
  return <div ref={box} className={className} style={style} />;
}
