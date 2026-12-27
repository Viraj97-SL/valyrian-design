'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './silk-field.js';

export type SilkFieldProps = {
  /** Any CSS colour. The dye of the silk. */
  color?: string;
  /** 1 is a slow breath. */
  speed?: number;
  /** Depth of the folds, 0.4 to 1.4. */
  relief?: number;
  /** How much cloth is in view. Larger means smaller folds. */
  scale?: number;
  /** 0 to 1. Evens out the light so text can lie on top. */
  quiet?: number;
  /** Let the pointer press and drag it. */
  interactive?: boolean;
  /** Show the pause button. If you turn it off, offer your own. */
  control?: boolean;
  paused?: boolean;
  onPausedChange?: (paused: boolean) => void;
  labels?: { pause?: string };
  children?: ReactNode; className?: string; style?: CSSProperties;
};

/** Children lie on top of the silk. The box takes its size from them, with a least height of 480px. */
export function SilkField({ color = '#aec6d6', paused, onPausedChange, children, className, style, ...options }: SilkFieldProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ pause(): void; play(): void; setColor(c: string): void; destroy(): void } | null>(null);
  const call = useRef(onPausedChange), dye = useRef(color), key = JSON.stringify(options); call.current = onPausedChange; dye.current = color;
  useEffect(() => {
    const el = box.current!, change = (e: Event) => call.current?.((e as CustomEvent<{ paused: boolean }>).detail.paused);
    el.addEventListener('silk-field:pause', change); api.current = mount(el, { ...JSON.parse(key), color: dye.current });
    return () => { el.removeEventListener('silk-field:pause', change); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { api.current?.setColor(color); }, [color]);
  useEffect(() => { if (paused !== undefined) paused ? api.current?.pause() : api.current?.play(); }, [paused, key]);
  return <div ref={box} style={{ minHeight: 480, ...style }}><div className={className}>{children}</div></div>;
}
