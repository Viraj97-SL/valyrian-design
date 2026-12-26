'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './leaf-shadow.js';

export type LeafShadowProps = {
  /** The plaster, as #rrggbb. Keep it light: text sits on it. */
  wall?: string;
  /** How strongly the pointer stirs the leaves. 0 turns the breeze off. */
  breeze?: number;
  /** 1 is a calm afternoon. */
  speed?: number;
  /** Darkness of the shade, 0 to 1. */
  depth?: number;
  /** Another number, another tree. */
  seed?: number;
  interactive?: boolean;
  /** Show the pause button. If you turn it off, offer your own. */
  control?: boolean;
  paused?: boolean;
  onPausedChange?: (paused: boolean) => void;
  labels?: { pause?: string };
  children?: ReactNode; className?: string; style?: CSSProperties;
};

/** Children lie on top of the wall. The box takes its size from them, with a least height of 520px. Use dark text. */
export function LeafShadow({ paused, onPausedChange, children, className, style, ...options }: LeafShadowProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ pause(): void; play(): void; destroy(): void } | null>(null);
  const call = useRef(onPausedChange), key = JSON.stringify(options); call.current = onPausedChange;
  useEffect(() => {
    const el = box.current!, change = (e: Event) => call.current?.((e as CustomEvent<{ paused: boolean }>).detail.paused);
    el.addEventListener('leaf-shadow:pause', change); api.current = mount(el, JSON.parse(key));
    return () => { el.removeEventListener('leaf-shadow:pause', change); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { if (paused !== undefined) paused ? api.current?.pause() : api.current?.play(); }, [paused, key]);
  return <div ref={box} style={{ minHeight: 520, ...style }}><div className={className}>{children}</div></div>;
}
