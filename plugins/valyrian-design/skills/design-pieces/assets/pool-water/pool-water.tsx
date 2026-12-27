'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './pool-water.js';

export type PoolWaterProps = {
  /** Glaze colours as #rrggbb. Keep the tile pale: dark text sits on it. */
  tile?: string; lane?: string;
  /** Where the lane line runs, 0 to 1 across. Shown only when the box is wider than tall. */
  laneAt?: number;
  /** 1 is a calm morning. */
  speed?: number;
  /** 0 to 1. How flat the water lies behind the children, so small text reads. */
  calm?: number;
  /** Ripples from the pointer. */
  interactive?: boolean;
  /** Show the pause button. If you turn it off, offer your own. */
  control?: boolean;
  paused?: boolean;
  onPausedChange?: (paused: boolean) => void;
  labels?: { pause?: string };
  children?: ReactNode; className?: string; style?: CSSProperties;
};

/** Children lie on top of the water. The box takes its size from them, with a least height of 520px. Use very dark text. */
export function PoolWater({ paused, onPausedChange, children, className, style, ...options }: PoolWaterProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ pause(): void; play(): void; destroy(): void } | null>(null);
  const call = useRef(onPausedChange), key = JSON.stringify(options); call.current = onPausedChange;
  useEffect(() => {
    const el = box.current!, change = (e: Event) => call.current?.((e as CustomEvent<{ paused: boolean }>).detail.paused);
    el.addEventListener('pool-water:pause', change); api.current = mount(el, JSON.parse(key));
    return () => { el.removeEventListener('pool-water:pause', change); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { if (paused !== undefined) paused ? api.current?.pause() : api.current?.play(); }, [paused, key]);
  return <div ref={box} style={{ minHeight: 520, ...style }}><div className={className}>{children}</div></div>;
}
