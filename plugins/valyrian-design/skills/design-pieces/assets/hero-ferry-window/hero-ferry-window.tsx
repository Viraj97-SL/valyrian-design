'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './hero-ferry-window.js';

export type Sailing = { time: string; note: string; fare: string; light: 'morning' | 'noon' | 'afternoon' | 'evening' | (string & {}) };
export type HeroFerryWindowProps = {
  brand?: string;
  nav?: { label: string; href: string }[];
  /** One entry for each line of the headline. */
  heading?: string[];
  body?: string;
  sailings?: Sailing[];
  /** Time of the sailing chosen at first. */
  selected?: string;
  /** {time} and {fare} are filled in. */
  book?: { label: string; href: string };
  /** Folder your own pictures are served from, ending in a slash. */
  base?: string;
  onChange?: (sailing: Sailing) => void;
  onBook?: (sailing: Sailing) => void;
  className?: string;
  style?: CSSProperties;
};

/** Fills the box it is given; the default height is the screen. */
export function HeroFerryWindow({ onChange, onBook, className, style, ...options }: HeroFerryWindowProps) {
  const box = useRef<HTMLDivElement>(null);
  const calls = useRef({ onChange, onBook });
  calls.current = { onChange, onBook };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!;
    const change = (e: Event) => calls.current.onChange?.((e as CustomEvent<Sailing>).detail);
    const book = (e: Event) => calls.current.onBook?.((e as CustomEvent<Sailing>).detail);
    el.addEventListener('hero-ferry-window:change', change);
    el.addEventListener('hero-ferry-window:book', book);
    const piece = mount(el, JSON.parse(key));
    return () => {
      el.removeEventListener('hero-ferry-window:change', change);
      el.removeEventListener('hero-ferry-window:book', book);
      piece.destroy();
    };
  }, [key]);
  return <div ref={box} className={className} style={{ height: '100svh', ...style }} />;
}
