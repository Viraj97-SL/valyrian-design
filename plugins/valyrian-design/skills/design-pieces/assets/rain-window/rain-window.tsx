'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './rain-window.js';

export type RainWindowProps = {
  /** Any picture. It is thrown out of focus for you, so a sharp one is right. From another site it needs CORS headers. */
  image?: string;
  /** What to keep in view when the picture has to be cut: shares of its width and height from the upper left. */
  focus?: [x: number, y: number];
  /** How hard it rains and how misted the pane is, 0 to 1. */
  rain?: number; mist?: number;
  /** 0 to 1. At 1 the picture is dark and calm enough for white text on top. */
  quiet?: number;
  speed?: number;
  /** Let the pointer wipe the mist. */
  wipe?: boolean;
  paused?: boolean;
  /** Names of the button that appears on keyboard focus. '' leaves it out: then give people your own way to pause. */
  holdLabel?: string; playLabel?: string;
  onPause?: (paused: boolean) => void;
  children?: ReactNode; className?: string; style?: CSSProperties;
};
type Rain = { quiet: number; rain: number; mist: number; pause(): void; play(): void; setImage(src: string): void; destroy(): void };

/** Fills the box it is given; children lie on top of the glass. */
export function RainWindow({ children, className, style, onPause, paused, ...options }: RainWindowProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<Rain | null>(null), first = useRef(options), call = useRef(onPause); call.current = onPause;
  const { image = '', rain = .55, mist = .9, quiet = 0 } = options, shown = useRef(image);
  useEffect(() => {
    const el = box.current!, hold = (e: Event) => call.current?.((e as CustomEvent<{ paused: boolean }>).detail.paused);
    el.addEventListener('rain-window:pause', hold); api.current = mount(el, first.current);
    return () => { el.removeEventListener('rain-window:pause', hold); api.current?.destroy(); api.current = null; };
  }, []);
  useEffect(() => { const a = api.current; if (a) Object.assign(a, { rain, mist, quiet }); }, [rain, mist, quiet]);
  useEffect(() => { if (shown.current !== image) { shown.current = image; api.current?.setImage(image); } }, [image]);
  useEffect(() => { if (paused !== undefined) paused ? api.current?.pause() : api.current?.play(); }, [paused]);
  return <div ref={box} className={className} style={{ height: 520, ...style }}>{children}</div>;
}
