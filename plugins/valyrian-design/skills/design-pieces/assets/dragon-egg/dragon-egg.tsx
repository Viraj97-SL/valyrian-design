'use client';
import { useEffect, useImperativeHandle, useRef, type CSSProperties, type Ref } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './dragon-egg.js';

export type DragonEggHandle = { press(): void; release(): void; readonly progress: number };
export type DragonEggProps = {
  label?: string;
  /** Seconds of holding before it hatches. Default 2.4. */
  holdSeconds?: number;
  onProgress?: (value: number, held: boolean) => void;
  onHatch?: () => void;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<DragonEggHandle>;
};

/** Give the wrapper a height; the egg fits itself inside. */
export function DragonEgg({ label, holdSeconds, onProgress, onHatch, className, style, ref }: DragonEggProps) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<(DragonEggHandle & { destroy(): void }) | null>(null);
  const calls = useRef({ onProgress, onHatch });
  calls.current = { onProgress, onHatch };

  useEffect(() => {
    const el = box.current!;
    const progress = (e: Event) => { const d = (e as CustomEvent<{ value: number; held: boolean }>).detail; calls.current.onProgress?.(d.value, d.held); };
    const hatch = () => calls.current.onHatch?.();
    el.addEventListener('progress', progress);
    el.addEventListener('hatch', hatch);
    api.current = mount(el, { label, holdSeconds });
    return () => {
      el.removeEventListener('progress', progress);
      el.removeEventListener('hatch', hatch);
      api.current?.destroy();
      api.current = null;
    };
  }, [label, holdSeconds]);

  useImperativeHandle(ref, () => ({
    press: () => api.current?.press(),
    release: () => api.current?.release(),
    get progress() { return api.current?.progress ?? 0; },
  }), []);

  return <div ref={box} className={className} style={{ height: 560, ...style }} />;
}
