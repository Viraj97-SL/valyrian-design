'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './hero-cider-flight.js';

export type Cider = { name: string; taste: string; from: string; with: string };
export type HeroCiderFlightProps = {
  brand?: string;
  nav?: { label: string; href: string }[];
  heading?: string;
  /** Four, one for each glass in the picture, left to right. */
  ciders?: Cider[];
  /** Name of the glass forward at first. */
  selected?: string;
  book?: { label: string; href: string };
  /** The words your law and licence need: age, responsible drinking. */
  note?: string;
  /** Folder your own pictures are served from, ending in a slash. */
  base?: string;
  onChange?: (cider: Cider) => void;
  onBook?: (cider: Cider) => void;
  className?: string;
  style?: CSSProperties;
};

/** Fills the box it is given; the default height is the screen. */
export function HeroCiderFlight({ onChange, onBook, className, style, ...options }: HeroCiderFlightProps) {
  const box = useRef<HTMLDivElement>(null);
  const calls = useRef({ onChange, onBook });
  calls.current = { onChange, onBook };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!;
    const change = (e: Event) => calls.current.onChange?.((e as CustomEvent<Cider>).detail);
    const book = (e: Event) => calls.current.onBook?.((e as CustomEvent<Cider>).detail);
    el.addEventListener('hero-cider-flight:change', change);
    el.addEventListener('hero-cider-flight:book', book);
    const piece = mount(el, JSON.parse(key));
    return () => {
      el.removeEventListener('hero-cider-flight:change', change);
      el.removeEventListener('hero-cider-flight:book', book);
      piece.destroy();
    };
  }, [key]);
  return <div ref={box} className={className} style={{ height: '100svh', ...style }} />;
}
