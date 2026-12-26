'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './passport-stamp.js';

export type StampDetail = { count: number; text: string; date: string; x: number; y: number };
export type PassportStampProps = {
  /** The large word. Keep it short, and unlike any official stamp. */
  text: string;
  /** The small line above it. */
  place?: string;
  /** A Date, or your own words for it. Today when left out. */
  date?: Date | string;
  /** Ink colour as #rrggbb. */
  ink?: string;
  /** Start with one impression already on the page. */
  first?: boolean;
  /** Name of the button for screen readers. */
  label?: string;
  onStamp?: (stamp: StampDetail) => void;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 520px. */
export function PassportStamp({ text, place, date, ink, first, label, onStamp, className, style }: PassportStampProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ set(o: object): void; destroy(): void } | null>(null);
  const call = useRef(onStamp); call.current = onStamp;
  // only what was given is passed on, so the defaults stay in one place
  const given = Object.fromEntries(Object.entries({ text, place, date, ink, label }).filter(([, v]) => v !== undefined));
  const words = useRef(given); words.current = given; const key = JSON.stringify(given);
  useEffect(() => {
    const el = box.current!, stamped = (e: Event) => call.current?.((e as CustomEvent<StampDetail>).detail);
    el.addEventListener('passport-stamp:stamp', stamped); api.current = mount(el, { ...words.current, ...(first === undefined ? {} : { first }) });
    return () => { el.removeEventListener('passport-stamp:stamp', stamped); api.current?.destroy(); api.current = null; };
  }, [first]);
  useEffect(() => { api.current?.set(words.current); }, [key]);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
