'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './hero-move-sentence.js';

export type MoveChoice = { home: string; floor: string; when: string };
export type MoveQuote = MoveChoice & { total: number };
export type MoveRates = {
  currency: string; personHour: number; van: number; stairsPerFloor: number; hoursPerFloor: number; roundTo: number;
  homes: { id: string; label: string; people: number; vans: number; hours: number; boxes: number; picture: string }[];
  floors: { id: string; label: string; above: number }[];
  when: { id: string; label: string; factor: number; why: string }[];
};
export type HeroMoveSentenceProps = {
  brand?: string;
  nav?: { label: string; href: string }[];
  heading?: string;
  /** The words before, between and after the three lists. */
  sentence?: [string, string, string, string];
  selected?: MoveChoice;
  rates?: MoveRates;
  /** Where the form goes, with home, floor and when in the address. */
  action?: string;
  book?: string;
  note?: string;
  stage?: string;
  ink?: string;
  /** Folder your own pictures are served from, ending in a slash. */
  base?: string;
  onChange?: (quote: MoveQuote) => void;
  /** Call event.preventDefault() to send the booking yourself. */
  onBook?: (quote: MoveQuote, event: Event) => void;
  className?: string;
  style?: CSSProperties;
};

/** Fills the box it is given; the default height is the screen. */
export function HeroMoveSentence({ onChange, onBook, className, style, ...options }: HeroMoveSentenceProps) {
  const box = useRef<HTMLDivElement>(null);
  const calls = useRef({ onChange, onBook });
  calls.current = { onChange, onBook };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!;
    const change = (e: Event) => calls.current.onChange?.((e as CustomEvent<MoveQuote>).detail);
    const book = (e: Event) => calls.current.onBook?.((e as CustomEvent<MoveQuote>).detail, e);
    el.addEventListener('hero-move-sentence:change', change);
    el.addEventListener('hero-move-sentence:book', book);
    const piece = mount(el, JSON.parse(key));
    return () => {
      el.removeEventListener('hero-move-sentence:change', change);
      el.removeEventListener('hero-move-sentence:book', book);
      piece.destroy();
    };
  }, [key]);
  return <div ref={box} className={className} style={{ height: '100svh', ...style }} />;
}
