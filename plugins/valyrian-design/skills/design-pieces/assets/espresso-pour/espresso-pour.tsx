import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './espresso-pour.js';

export type EspressoPourProps = {
  /** Progress, 0 to 1. Going back below the last value clears the cup and starts a new pour. */
  value: number;
  /** What is loading, for screen readers. */
  label?: string;
  /** Said once, when the cup is full. */
  ready?: string;
  /** Give the finished cup a label and it becomes a button that calls onAgain. */
  again?: string;
  /** Fires when the last drop has settled, about four seconds after value reaches 1. */
  onDone?: () => void;
  onAgain?: () => void;
  /** 'fade' dissolves the photograph into the page. It suits pages close in tone to the picture. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 480px. */
export function EspressoPour({ value, onDone, onAgain, className, style, label, ready, again, edge }: EspressoPourProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ set(v: number): void; destroy(): void } | null>(null);
  const calls = useRef({ onDone, onAgain }); calls.current = { onDone, onAgain };
  const now = useRef(value); now.current = value;
  useEffect(() => {
    const el = box.current!, done = () => calls.current.onDone?.(), more = () => calls.current.onAgain?.();
    el.addEventListener('espresso-pour:done', done); el.addEventListener('espresso-pour:again', more);
    api.current = mount(el, { value: now.current, label: label ?? 'Loading', ready: ready ?? 'Ready', again: again ?? '', ...(edge && { edge }) });
    return () => { el.removeEventListener('espresso-pour:done', done); el.removeEventListener('espresso-pour:again', more); api.current?.destroy(); api.current = null; };
  }, [label, ready, again, edge]);
  useEffect(() => { api.current?.set(value); }, [value]);
  return <div ref={box} className={className} style={{ height: 480, ...style }} />;
}
