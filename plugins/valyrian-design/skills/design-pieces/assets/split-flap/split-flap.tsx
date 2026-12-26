import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './split-flap.js';

export type FlapMessage = string | { text: string; /** Lines of the text, counted from 0, printed in the second colour. */ accent?: number[] };
export type SplitFlapProps = {
  /** Words on the board. Line breaks start a new row, long lines wrap. Changing it turns the flaps. */
  text?: string;
  accent?: number[];
  /** Several messages: the board becomes a button that shows the next one. */
  messages?: FlapMessage[];
  /** Seconds between messages. 0 waits for a click. It holds while pointed at or focused. */
  every?: number;
  align?: 'left' | 'center';
  /** 14 by 4, or 8 by 6. "auto" goes by the shape of the box. */
  layout?: 'auto' | 'wide' | 'tall';
  ink?: string; accentColor?: string; label?: string; sound?: boolean;
  onSettle?: (text: string) => void;
  /** 'fade' dissolves the photograph into the page. It suits pages close in tone to the picture. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 480px. */
export function SplitFlap({ text = '', accent, onSettle, className, style, ...options }: SplitFlapProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ text: string; set(t: string, o?: object): void; destroy(): void } | null>(null);
  const settle = useRef(onSettle); settle.current = onSettle;
  const latest = useRef({ text, accent }); latest.current = { text, accent };
  const key = JSON.stringify(options), rows = JSON.stringify(accent ?? []);
  useEffect(() => {
    const el = box.current!, done = (e: Event) => settle.current?.((e as CustomEvent<{ text: string }>).detail.text);
    el.addEventListener('split-flap:settle', done);
    api.current = mount(el, { ...JSON.parse(key), ...latest.current });
    return () => { el.removeEventListener('split-flap:settle', done); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { if (text && api.current && api.current.text !== text) api.current.set(text, { accent: JSON.parse(rows) }); }, [text, rows]);
  return <div ref={box} className={className} style={{ height: 480, ...style }} />;
}
