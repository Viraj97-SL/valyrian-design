'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './embroidered-title.js';

export type EmbroideredTitleProps = {
  /** The words to sew: Latin letters, accents, digits and simple punctuation. A line break starts a new line on wide boxes. */
  text: string;
  /** Colours as #rrggbb: the letters' thread, the hem thread, the cloth. */
  thread?: string; hem?: string; cloth?: string;
  /** Heading level of the hidden heading that screen readers hear. */
  level?: 1 | 2 | 3 | 4 | 5 | 6;
  /** Sew it in when it appears. Off shows it finished. */
  sew?: boolean;
  onSewn?: () => void;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 520px. */
export function EmbroideredTitle({ text, onSewn, className, style, thread, hem, cloth, level, sew }: EmbroideredTitleProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ setText(t: string): void; destroy(): void } | null>(null);
  const call = useRef(onSewn), words = useRef(text); call.current = onSewn; words.current = text;
  const key = JSON.stringify({ thread, hem, cloth, level, sew });
  useEffect(() => {
    const el = box.current!, sewn = () => call.current?.();
    el.addEventListener('embroidered-title:sewn', sewn); api.current = mount(el, { ...JSON.parse(key), text: words.current });
    return () => { el.removeEventListener('embroidered-title:sewn', sewn); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { api.current?.setText(text); }, [text]);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
