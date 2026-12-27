'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './window-blinds.js';

export type WindowBlindsProps = {
  /** 0 closed, 1 wide open. Leave out to let the blinds keep their own. */
  value?: number;
  /** Where they start when value is left out. */
  defaultValue?: number;
  /** While they are moved by hand or key. Use it to drive brightness or a theme. */
  onChange?: (value: number) => void;
  /** Drag on the picture as well as on the wand. */
  interactive?: boolean;
  /** Name of the slider, for screen readers. */
  label?: string;
  children?: ReactNode; className?: string; style?: CSSProperties;
};

/** Children lie on top of the wall. The box takes its size from them, with a least height of 520px. Use very dark text. */
export function WindowBlinds({ value, defaultValue = 0.62, onChange, interactive, label, children, className, style }: WindowBlindsProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ set(v: number): void; value: number; destroy(): void } | null>(null);
  const call = useRef(onChange), start = useRef(value ?? defaultValue); call.current = onChange;
  useEffect(() => {
    const el = box.current!, change = (e: Event) => { const v = (e as CustomEvent<{ value: number }>).detail.value; start.current = v; call.current?.(v); };
    el.addEventListener('window-blinds:change', change); api.current = mount(el, { value: start.current, interactive, label });
    return () => { el.removeEventListener('window-blinds:change', change); api.current?.destroy(); api.current = null; };
  }, [interactive, label]);
  useEffect(() => { if (value !== undefined && api.current && Math.abs(api.current.value - value) > 0.001) api.current.set(value); }, [value]);
  return <div ref={box} style={{ minHeight: 520, ...style }}><div className={className}>{children}</div></div>;
}
