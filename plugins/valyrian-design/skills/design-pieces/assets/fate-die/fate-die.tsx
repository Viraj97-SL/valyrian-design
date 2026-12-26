'use client';
import { useEffect, useImperativeHandle, useRef, type CSSProperties, type Ref } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './fate-die.js';

export type FateDieHandle = { throw(): void; readonly value: number | null };
export type FateDieProps = {
  label?: string;
  touchAction?: CSSProperties['touchAction'];
  onThrow?: () => void;
  /** Called with 1 to 20 once the die lies still. */
  onSettle?: (value: number) => void;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<FateDieHandle>;
};

/** Give the wrapper a height; the tray fits itself inside. */
export function FateDie({ label, touchAction, onThrow, onSettle, className, style, ref }: FateDieProps) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<(FateDieHandle & { destroy(): void }) | null>(null);
  const calls = useRef({ onThrow, onSettle });
  calls.current = { onThrow, onSettle };

  useEffect(() => {
    const el = box.current!;
    const thrown = () => calls.current.onThrow?.();
    const settle = (e: Event) => calls.current.onSettle?.((e as CustomEvent<{ value: number }>).detail.value);
    el.addEventListener('throw', thrown);
    el.addEventListener('settle', settle);
    api.current = mount(el, { label, touchAction });
    return () => {
      el.removeEventListener('throw', thrown);
      el.removeEventListener('settle', settle);
      api.current?.destroy();
      api.current = null;
    };
  }, [label, touchAction]);

  useImperativeHandle(ref, () => ({
    throw: () => api.current?.throw(),
    get value() { return api.current?.value ?? null; },
  }), []);

  return <div ref={box} className={className} style={{ height: 560, ...style }} />;
}
