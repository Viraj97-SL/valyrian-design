'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './linen-curtain.js';

export type LinenCurtainProps = {
  /** The cloth, as #rrggbb. Keep it pale: dark text sits on it. */
  linen?: string;
  /** How strongly the pointer stirs it. 0 turns the draught off. */
  breeze?: number;
  /** 1 is a still morning. */
  speed?: number;
  /** 0 to 1. How flat the folds lie behind the children. */
  calm?: number;
  interactive?: boolean;
  /** Show the pause button. If you turn it off, offer your own. */
  control?: boolean;
  paused?: boolean;
  onPausedChange?: (paused: boolean) => void;
  labels?: { pause?: string };
  children?: ReactNode; className?: string; style?: CSSProperties;
};

/** Children lie on top of the curtain. The box takes its size from them, with a least height of 520px. Use dark text. */
export function LinenCurtain({ paused, onPausedChange, children, className, style, ...options }: LinenCurtainProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ pause(): void; play(): void; destroy(): void } | null>(null);
  const call = useRef(onPausedChange), key = JSON.stringify(options); call.current = onPausedChange;
  useEffect(() => {
    const el = box.current!, change = (e: Event) => call.current?.((e as CustomEvent<{ paused: boolean }>).detail.paused);
    el.addEventListener('linen-curtain:pause', change); api.current = mount(el, JSON.parse(key));
    return () => { el.removeEventListener('linen-curtain:pause', change); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { if (paused !== undefined) paused ? api.current?.pause() : api.current?.play(); }, [paused, key]);
  return <div ref={box} style={{ minHeight: 520, ...style }}><div className={className}>{children}</div></div>;
}
