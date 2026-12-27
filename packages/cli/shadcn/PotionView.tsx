'use client';
// Added by valyrian-design: Potion. The piece itself is in the served valyrian/potion/ folder.
// The component from the library, with only its import of the runtime changed.
import { useEffect, useRef, type CSSProperties } from 'react';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mount: any;
/** Hands over the runtime once it has loaded. */
export const provide = (loaded: unknown) => { mount = loaded; };

export interface PotionProps {
  /** Progress from 0 to `max`. Leave undefined for the indeterminate, stirred state. */
  value?: number;
  max?: number;
  /** Accessible name. */
  label?: string;
  /** Liquid colour while working, as a hex string. */
  color?: string;
  /** Liquid colour when finished. */
  doneColor?: string;
  showValue?: boolean;
  busyText?: string;
  doneText?: string;
  /** Image shown when WebGL is not available. */
  fallback?: string;
  onComplete?: () => void;
  /** Any CSS colour for the surface round the object. Lettering turns light or dark to suit it. */
  stage?: string;
  /** 'fade' dissolves the picture into the page, so there is no rectangle. */
  edge?: 'fade';
  className?: string;
  style?: CSSProperties;
}

interface PotionApi { set(value: number): void; indeterminate: boolean; stir(x: number, z?: number): void; destroy(): void }

export function Potion({ value, max, label, color, doneColor, showValue, busyText, doneText, fallback, onComplete, stage, edge, className, style }: PotionProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<PotionApi | null>(null);
  const complete = useRef(onComplete);
  complete.current = onComplete;

  useEffect(() => {
    const el = host.current!;
    const given = Object.fromEntries(Object.entries({ max, label, color, doneColor, showValue, busyText, doneText, fallback, stage, edge }).filter(([, v]) => v !== undefined));
    api.current = mount(el, given);
    const done = () => complete.current?.();
    el.addEventListener('complete', done);
    return () => { el.removeEventListener('complete', done); api.current?.destroy(); api.current = null; };
  }, [max, label, color, doneColor, showValue, busyText, doneText, fallback, stage, edge]);

  // Declared after the mount effect, so a remount gets its value back in the same commit.
  useEffect(() => {
    if (!api.current) return;
    if (value === undefined) api.current.indeterminate = true; else api.current.set(value);
  }, [value, max, label, color, doneColor, showValue, busyText, doneText, fallback, stage, edge]);

  return <div ref={host} className={className} style={{ width: '100%', height: '100%', ...style }} />;
}
