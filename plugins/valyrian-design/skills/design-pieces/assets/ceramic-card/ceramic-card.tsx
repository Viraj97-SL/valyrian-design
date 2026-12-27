'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './ceramic-card.js';

export type CeramicSide = 'front' | 'back';
export type CeramicFront = { title: string; kind?: string; name?: string; number?: string; until?: string };
export type CeramicBack = { title: string; /** Up to four short lines. */ lines?: string[]; /** Written on the strip of bare clay. */ sign?: string; note?: string };
export type CeramicCardProps = {
  front: CeramicFront;
  back: CeramicBack;
  /** Which side shows first. */
  side?: CeramicSide;
  /** Glaze as #rrggbb. stage is the backdrop: any CSS colour, met exactly on screen. */
  glaze?: string; stage?: string;
  /** Name of the card, and of the button that turns it. */
  label?: string; turn?: string;
  /** Called when the card lands. */
  onFlip?: (side: CeramicSide) => void;
  /** 'fade' dissolves the picture into the page, so there is no rectangle. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
};
type Api = { update(x: { front: CeramicFront; back: CeramicBack }): void; destroy(): void };

/** Fills the box it is given; the default height is 520px. */
export function CeramicCard({ front, back, onFlip, className, style, ...options }: CeramicCardProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null), call = useRef(onFlip); call.current = onFlip;
  const key = JSON.stringify(options), words = JSON.stringify({ front, back }), shown = useRef('');
  useEffect(() => {
    const el = box.current!, flip = (e: Event) => call.current?.((e as CustomEvent<{ side: CeramicSide }>).detail.side);
    el.addEventListener('ceramic-card:flip', flip); shown.current = words; api.current = mount(el, { ...JSON.parse(key), ...JSON.parse(words) }) as Api;
    return () => { el.removeEventListener('ceramic-card:flip', flip); api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- new words are handed over below, without a remount
  }, [key]);
  useEffect(() => { if (shown.current !== words) { shown.current = words; api.current?.update(JSON.parse(words)); } }, [words]);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
