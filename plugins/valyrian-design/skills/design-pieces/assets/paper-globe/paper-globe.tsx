'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './paper-globe.js';

export type GlobePlace = { name: string; lat: number; lon: number; /** Pin colour, any CSS hex. */ color?: string };
export type PaperGlobeProps = {
  /** Up to twelve. */
  places?: GlobePlace[];
  /** Name of the chosen place. Leave out to let the globe keep its own. */
  value?: string;
  onChange?: (place: GlobePlace) => void;
  /** Fires when the place faces the viewer. */
  onArrive?: (place: GlobePlace) => void;
  /** Turn slowly when left alone after a drag. */
  spin?: boolean;
  label?: string; hint?: string;
  /** Paper colours as hex. */
  colors?: Partial<Record<'stage' | 'sea' | 'shoal' | 'land' | 'hill' | 'peak' | 'top', string>>;
  /** Any CSS colour for the surface round the object. Lettering turns light or dark to suit it. */
  stage?: string;
  /** 'fade' dissolves the picture into the page, so there is no rectangle. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 600px. */
export function PaperGlobe({ value, onChange, onArrive, className, style, ...options }: PaperGlobeProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ value: string | null; go(v: string): void; destroy(): void } | null>(null);
  const calls = useRef({ onChange, onArrive }); calls.current = { onChange, onArrive };
  const now = useRef(value), key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, read = (e: Event) => (e as CustomEvent<{ place: GlobePlace }>).detail.place;
    const change = (e: Event) => { now.current = read(e).name; calls.current.onChange?.(read(e)); }, arrive = (e: Event) => calls.current.onArrive?.(read(e));
    el.addEventListener('paper-globe:change', change); el.addEventListener('paper-globe:arrive', arrive);
    api.current = mount(el, { ...JSON.parse(key), value: now.current });
    return () => { el.removeEventListener('paper-globe:change', change); el.removeEventListener('paper-globe:arrive', arrive); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { if (value && api.current && api.current.value !== value) api.current.go(value); }, [value]);
  return <div ref={box} className={className} style={{ height: 600, ...style }} />;
}
