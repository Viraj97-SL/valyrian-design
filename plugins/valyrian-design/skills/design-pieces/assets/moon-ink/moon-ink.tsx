'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-expect-error plain ES module without type declarations
import { mount } from './moon-ink.js';

export interface MoonInkProps {
  text: string;
  /** Canvas font shorthand with the size written as `1em`, for example `700 1em "Cormorant Garamond", serif`. */
  font?: string;
  /** Letter spacing in em. */
  letterSpacing?: number;
  /** Element that holds the real text for assistive technology. */
  tag?: 'h1' | 'h2' | 'h3' | 'p' | 'blockquote';
  /** Size of the pool of moonlight; the slab is about 1.8 high. */
  radius?: number;
  showText?: string;
  hideText?: string;
  /** Light the whole line from outside. */
  revealed?: boolean;
  onReveal?: (revealed: boolean) => void;
  className?: string;
  style?: CSSProperties;
}

interface MoonInkApi { reveal(on: boolean): void; readonly revealed: boolean; setText(text: string): void; aim(x: number, y: number): void; destroy(): void }

export function MoonInk({ text, font, letterSpacing, tag, radius, showText, hideText, revealed, onReveal, className, style }: MoonInkProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<MoonInkApi | null>(null);
  const current = useRef({ text, onReveal });
  current.current = { text, onReveal };
  const cut = useRef(text);

  useEffect(() => {
    const el = host.current!;
    const given = Object.fromEntries(Object.entries({ font, letterSpacing, tag, radius, showText, hideText }).filter(([, v]) => v !== undefined));
    cut.current = current.current.text;
    api.current = mount(el, { text: cut.current, ...given });
    const onRev = (e: Event) => current.current.onReveal?.((e as CustomEvent).detail.revealed);
    el.addEventListener('reveal', onRev);
    return () => { el.removeEventListener('reveal', onRev); api.current?.destroy(); api.current = null; };
  }, [font, letterSpacing, tag, radius, showText, hideText]);

  useEffect(() => { if (cut.current !== text) { cut.current = text; api.current?.setText(text); } }, [text]);
  useEffect(() => { if (revealed !== undefined) api.current?.reveal(revealed); }, [revealed, font, letterSpacing, tag, radius, showText, hideText]);

  return <div ref={host} className={className} style={{ width: '100%', height: '100%', ...style }} />;
}
