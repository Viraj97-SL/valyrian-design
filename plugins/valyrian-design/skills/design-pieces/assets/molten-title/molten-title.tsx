'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-expect-error plain ES module without type declarations
import { mount } from './molten-title.js';

export interface MoltenTitleProps {
  text: string;
  /** Canvas font shorthand with the size written as `1em`, for example `900 1em Besley, serif`. Heavy faces cast best. */
  font?: string;
  /** Letter spacing in em. */
  letterSpacing?: number;
  metal?: 'bronze' | 'iron';
  /** Linear RGB of the moulding sand. */
  sand?: [number, number, number];
  tag?: 'h1' | 'h2' | 'h3' | 'p';
  /** Pour as soon as it is ready. When false it starts as a cold casting. */
  autoplay?: boolean;
  /** Seconds to fill the mould. */
  pourTime?: number;
  /** 1 is normal; higher cools faster. */
  coolRate?: number;
  pourText?: string;
  onPour?: () => void;
  /** The mould is full. */
  onCast?: () => void;
  onCooled?: () => void;
  className?: string;
  style?: CSSProperties;
}

interface MoltenTitleApi { pour(): void; finish(): void; setText(text: string): void; setMetal(metal: string): void; readonly state: string; destroy(): void }

export function MoltenTitle({ text, font, letterSpacing, metal, sand, tag, autoplay, pourTime, coolRate, pourText, onPour, onCast, onCooled, className, style }: MoltenTitleProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<MoltenTitleApi | null>(null);
  const now = useRef({ text, onPour, onCast, onCooled });
  now.current = { text, onPour, onCast, onCooled };
  const shown = useRef(text);
  const sandKey = sand?.join();

  useEffect(() => {
    const el = host.current!;
    const given = Object.fromEntries(Object.entries({ font, letterSpacing, metal, sand, tag, autoplay, pourTime, coolRate, pourText }).filter(([, v]) => v !== undefined));
    const pour = () => now.current.onPour?.(), cast = () => now.current.onCast?.(), cooled = () => now.current.onCooled?.();
    el.addEventListener('pour', pour); el.addEventListener('cast', cast); el.addEventListener('cooled', cooled);
    shown.current = now.current.text;
    api.current = mount(el, { text: shown.current, ...given });
    return () => { el.removeEventListener('pour', pour); el.removeEventListener('cast', cast); el.removeEventListener('cooled', cooled); api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [font, letterSpacing, metal, sandKey, tag, autoplay, pourTime, coolRate, pourText]);

  useEffect(() => { if (shown.current !== text) { shown.current = text; api.current?.setText(text); } }, [text]);

  return <div ref={host} className={className} style={{ width: '100%', height: '100%', ...style }} />;
}
