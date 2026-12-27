'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './hero-paint-room.js';

export type PaintColour = { name: string; hex: string };
export type HeroPaintRoomProps = {
  brand?: string;
  nav?: { label: string; href: string }[];
  heading?: string;
  body?: string;
  /** Up to six, one for each card in the picture. */
  colours?: PaintColour[];
  /** Name of the colour on the wall at first. */
  selected?: string;
  /** {name} becomes the colour's name (lower case in the address). */
  order?: { label: string; href: string };
  note?: string;
  /** Folder your own pictures are served from, ending in a slash. */
  base?: string;
  onChange?: (colour: PaintColour) => void;
  onOrder?: (colour: PaintColour) => void;
  className?: string;
  style?: CSSProperties;
};

/** Fills the box it is given; the default height is the screen. */
export function HeroPaintRoom({ onChange, onOrder, className, style, ...options }: HeroPaintRoomProps) {
  const box = useRef<HTMLDivElement>(null);
  const calls = useRef({ onChange, onOrder });
  calls.current = { onChange, onOrder };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!;
    const change = (e: Event) => calls.current.onChange?.((e as CustomEvent<PaintColour>).detail);
    const order = (e: Event) => calls.current.onOrder?.((e as CustomEvent<PaintColour>).detail);
    el.addEventListener('hero-paint-room:change', change);
    el.addEventListener('hero-paint-room:order', order);
    const piece = mount(el, JSON.parse(key));
    return () => {
      el.removeEventListener('hero-paint-room:change', change);
      el.removeEventListener('hero-paint-room:order', order);
      piece.destroy();
    };
  }, [key]);
  return <div ref={box} className={className} style={{ height: '100svh', ...style }} />;
}
