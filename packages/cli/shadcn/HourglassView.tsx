'use client';
// Added by valyrian-design: Hourglass. The piece itself is in the served valyrian/hourglass/ folder.
// The component from the library, with only its import of the runtime changed.
import { useEffect, useRef, type CSSProperties } from 'react';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mount: any;
/** Hands over the runtime once it has loaded. */
export const provide = (loaded: unknown) => { mount = loaded; };

export interface HourglassProps {
  /** Starting length in minutes. */
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  /** Accessible name of the slider. */
  label?: string;
  /** Run as soon as the glass is released. */
  autostart?: boolean;
  /** Image shown when WebGL is not available. */
  fallback?: string;
  onInput?: (minutes: number) => void;
  onChange?: (minutes: number) => void;
  onTick?: (secondsLeft: number) => void;
  onComplete?: () => void;
  /** Any CSS colour for the surface round the object. Lettering turns light or dark to suit it. */
  stage?: string;
  /** 'fade' dissolves the picture into the page, so there is no rectangle. */
  edge?: 'fade';
  className?: string;
  style?: CSSProperties;
}

interface HourglassApi { value: number; readonly remaining: number; readonly state: string; start(): void; pause(): void; destroy(): void }

export function Hourglass({ value, min, max, step, label, autostart, fallback, onInput, onChange, onTick, onComplete, stage, edge, className, style }: HourglassProps) {
  const host = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onInput, onChange, onTick, onComplete });
  handlers.current = { onInput, onChange, onTick, onComplete };

  useEffect(() => {
    const el = host.current!;
    const given = Object.fromEntries(Object.entries({ value, min, max, step, label, autostart, fallback, stage, edge }).filter(([, v]) => v !== undefined));
    const api: HourglassApi = mount(el, given);
    const input = (e: Event) => handlers.current.onInput?.((e as CustomEvent).detail.value);
    const change = (e: Event) => handlers.current.onChange?.((e as CustomEvent).detail.value);
    const tick = (e: Event) => handlers.current.onTick?.((e as CustomEvent).detail.remaining);
    const done = () => handlers.current.onComplete?.();
    el.addEventListener('input', input); el.addEventListener('change', change);
    el.addEventListener('tick', tick); el.addEventListener('complete', done);
    return () => {
      el.removeEventListener('input', input); el.removeEventListener('change', change);
      el.removeEventListener('tick', tick); el.removeEventListener('complete', done);
      api.destroy();
    };
    // Mounted once per configuration; `value` is the starting value only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [min, max, step, label, autostart, fallback, stage, edge]);

  return <div ref={host} className={className} style={{ width: '100%', height: '100%', ...style }} />;
}
