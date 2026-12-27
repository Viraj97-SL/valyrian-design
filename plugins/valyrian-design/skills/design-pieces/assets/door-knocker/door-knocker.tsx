'use client';
import { useEffect, useImperativeHandle, useRef, type CSSProperties, type Ref } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './door-knocker.js';

export type DoorKnockerState = 'idle' | 'struck' | 'waiting' | 'answered';
export type DoorKnockerHandle = { knock(): void; answer(): void; reset(): void; readonly state: DoorKnockerState };
export type DoorKnockerProps = {
  label?: string;
  /** Return a promise and the light stays on under the door until it settles; a rejection resets it. */
  onKnock?: (detail: { strength: number }) => void | Promise<unknown>;
  onStateChange?: (state: DoorKnockerState) => void;
  /** Seconds until it is answered when onKnock returns no promise. Default 2.6. */
  waitSeconds?: number;
  /** Seconds it stays answered. 0 keeps it. Default 4.5. */
  staySeconds?: number;
  sound?: boolean;
  words?: Partial<Record<'struck' | 'waiting' | 'answered' | 'failed', string>>;
  className?: string; style?: CSSProperties; ref?: Ref<DoorKnockerHandle>;
};

/** Fills the box it is given; the default height is 560px. */
export function DoorKnocker({ onKnock, onStateChange, className, style, ref, ...options }: DoorKnockerProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<(DoorKnockerHandle & { destroy(): void }) | null>(null);
  const calls = useRef({ onKnock, onStateChange }); calls.current = { onKnock, onStateChange };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, tell = (e: Event) => calls.current.onStateChange?.((e as CustomEvent<{ state: DoorKnockerState }>).detail.state);
    el.addEventListener('door-knocker:state', tell);
    api.current = mount(el, { ...JSON.parse(key), onKnock: (d: { strength: number }) => calls.current.onKnock?.(d) });
    return () => { el.removeEventListener('door-knocker:state', tell); api.current?.destroy(); api.current = null; };
  }, [key]);
  useImperativeHandle(ref, () => ({ knock: () => api.current?.knock(), answer: () => api.current?.answer(), reset: () => api.current?.reset(), get state() { return api.current?.state ?? 'idle'; } }), []);
  return <div ref={box} className={className} style={{ height: 560, ...style }} />;
}
