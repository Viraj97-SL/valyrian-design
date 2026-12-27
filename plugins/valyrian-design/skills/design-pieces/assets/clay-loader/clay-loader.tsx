'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './clay-loader.js';

export type ClayLoaderProps = {
  /** 0 to 100. Null or left out: no known end, the clay is coned up and down. */
  value?: number | null;
  /** Shown under the wheel and read as the name of the progress bar. */
  label?: string;
  /** Shown at 100. */
  done?: string;
  /** Clay and glaze as #rrggbb. stage is the studio paper: any CSS colour, met exactly on screen. */
  clay?: string; glaze?: string; stage?: string;
  /** The glaze has run and the wheel is still. */
  onDone?: () => void;
  /** 'fade' dissolves the picture into the page, so there is no rectangle. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
};
type Api = { set(value: number | null, label?: string): void; destroy(): void };

/** Fills the box it is given; the default height is 420px. */
export function ClayLoader({ value = null, label = 'Loading', done = 'Ready', clay, glaze, stage, onDone, edge, className, style }: ClayLoaderProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null), call = useRef(onDone); call.current = onDone;
  useEffect(() => {
    const el = box.current!, over = () => call.current?.(); el.addEventListener('clay-loader:done', over);
    api.current = mount(el, { value, label, done, ...(clay && { clay }), ...(glaze && { glaze }), ...(stage && { stage }), ...(edge && { edge }) }) as Api;
    return () => { el.removeEventListener('clay-loader:done', over); api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- value and label are handed over below, without a remount
  }, [done, clay, glaze, stage, edge]);
  useEffect(() => { api.current?.set(value, label); }, [value, label]);
  return <div ref={box} className={className} style={{ height: 420, ...style }} />;
}
