'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-expect-error plain ES module without type declarations
import { mount } from './gold-leaf.js';

type Linear = [number, number, number];

export interface GoldLeafProps {
  text: string;
  /** Canvas font shorthand with the size written as `1em`, for example `400 1em "Young Serif", serif`. Sturdy serifs carve best. */
  font?: string;
  /** Letter spacing in em. */
  letterSpacing?: number;
  tag?: 'h1' | 'h2' | 'h3' | 'p';
  /** Share of the first line that is already gilded, 0 to 1. */
  start?: number;
  /** Colours in linear RGB. */
  table?: Linear;
  ground?: Linear;
  clay?: Linear;
  gold?: Linear;
  allText?: string;
  againText?: string;
  /** Read out when the last letter is covered. */
  doneText?: string;
  onProgress?: (value: number) => void;
  onGilded?: () => void;
  onCleared?: () => void;
  className?: string;
  style?: CSSProperties;
}

interface GoldLeafApi { gild(): void; clear(): void; setText(text: string): void; readonly progress: number; destroy(): void }

export function GoldLeaf({ text, onProgress, onGilded, onCleared, className, style, ...look }: GoldLeafProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<GoldLeafApi | null>(null);
  const now = useRef({ text, onProgress, onGilded, onCleared });
  now.current = { text, onProgress, onGilded, onCleared };
  const shown = useRef(text);
  const key = JSON.stringify(look);

  useEffect(() => {
    const el = host.current!;
    const progress = (e: Event) => now.current.onProgress?.((e as CustomEvent).detail.value), gilded = () => now.current.onGilded?.(), cleared = () => now.current.onCleared?.();
    el.addEventListener('progress', progress); el.addEventListener('gilded', gilded); el.addEventListener('cleared', cleared);
    shown.current = now.current.text;
    api.current = mount(el, { text: shown.current, ...JSON.parse(key) });
    return () => { el.removeEventListener('progress', progress); el.removeEventListener('gilded', gilded); el.removeEventListener('cleared', cleared); api.current?.destroy(); api.current = null; };
  }, [key]);

  useEffect(() => { if (shown.current !== text) { shown.current = text; api.current?.setText(text); } }, [text]);

  return <div ref={host} className={className} style={{ width: '100%', height: '100%', ...style }} />;
}
