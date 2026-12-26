'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './sand-garden.js';

type Spot = [x: number, y: number] | null;
export type SandGardenProps = {
  /** 'move': the pointer rakes as it passes. 'press': only while held down. 'none': nothing to touch. */
  rake?: 'move' | 'press' | 'none';
  /** 0 to 1. At 1 the sand is pale and even enough for dark text on top. Keep words off the stones. */
  quiet?: number;
  /** Sand colour as #rrggbb. */
  sand?: string;
  /** Places of the big, the middle and the small stone, as shares of width and height from the upper left. null leaves one out. */
  stones?: [Spot, Spot, Spot];
  /** Let the garden go back to how it was, some time after the last stroke. */
  settle?: boolean;
  paused?: boolean;
  /** Names of the button that appears on keyboard focus and stops the moving shade. '' leaves it out. */
  holdLabel?: string; playLabel?: string;
  /** A stroke has ended; its length in rake widths. */
  onRake?: (length: number) => void;
  onPause?: (paused: boolean) => void;
  children?: ReactNode; className?: string; style?: CSSProperties;
};
type Garden = { quiet: number; pause(): void; play(): void; destroy(): void };

/** Fills the box it is given; children lie on top of the sand. */
export function SandGarden({ children, className, style, onRake, onPause, paused, quiet = 0, ...options }: SandGardenProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<Garden | null>(null), call = useRef({ onRake, onPause }); call.current = { onRake, onPause };
  const key = JSON.stringify(options), now = useRef({ quiet, paused }); now.current = { quiet, paused };
  useEffect(() => {
    const el = box.current!, ac = new AbortController(), on = (name: string, f: (e: CustomEvent) => void) => el.addEventListener(name, f as EventListener, { signal: ac.signal });
    on('sand-garden:rake', e => call.current.onRake?.(e.detail.length)); on('sand-garden:pause', e => call.current.onPause?.(e.detail.paused));
    const garden: Garden = mount(el, { ...JSON.parse(key), quiet: now.current.quiet }); api.current = garden; if (now.current.paused) garden.pause();
    return () => { ac.abort(); garden.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { if (api.current) api.current.quiet = quiet; }, [quiet]);
  useEffect(() => { if (paused !== undefined) paused ? api.current?.pause() : api.current?.play(); }, [paused]);
  return <div ref={box} className={className} style={{ height: 520, ...style }}>{children}</div>;
}
