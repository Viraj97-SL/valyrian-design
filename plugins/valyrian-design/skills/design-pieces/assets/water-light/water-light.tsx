'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './water-light.js';

export type WaterLightProps = {
  /** The limewash, as #rrggbb. Keep it pale: dark text sits on it. */
  wall?: string;
  /** 1 is still water in a harbour. */
  speed?: number;
  /** 0 to 1. How quiet the light stays behind the children. */
  calm?: number;
  /** Lets the pointer drop rings into the water. */
  interactive?: boolean;
  /** Show the pause button. If you turn it off, offer your own. */
  control?: boolean;
  paused?: boolean;
  onPausedChange?: (paused: boolean) => void;
  labels?: { pause?: string };
  children?: ReactNode; className?: string; style?: CSSProperties;
};

/** Children lie on top of the wall. The box takes its size from them, with a least height of 520px. Use dark text. */
export function WaterLight({ paused, onPausedChange, children, className, style, ...options }: WaterLightProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ pause(): void; play(): void; destroy(): void } | null>(null);
  const call = useRef(onPausedChange), key = JSON.stringify(options); call.current = onPausedChange;
  useEffect(() => {
    const el = box.current!, change = (e: Event) => call.current?.((e as CustomEvent<{ paused: boolean }>).detail.paused);
    el.addEventListener('water-light:pause', change); api.current = mount(el, JSON.parse(key));
    return () => { el.removeEventListener('water-light:pause', change); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { if (paused !== undefined) paused ? api.current?.pause() : api.current?.play(); }, [paused, key]);
  return <div ref={box} style={{ minHeight: 520, ...style }}><div className={className}>{children}</div></div>;
}
