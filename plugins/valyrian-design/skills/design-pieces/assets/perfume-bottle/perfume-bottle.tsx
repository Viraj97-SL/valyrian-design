'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './perfume-bottle.js';

export type PerfumeBottleProps = {
  /** Which way it faces at first, in degrees. */
  degrees?: number;
  /** Controlled stopper. Leave out to let the flask keep its own. */
  open?: boolean;
  onTurn?: (degrees: number) => void;
  onStopper?: (open: boolean) => void;
  label?: string; stopperLabel?: string;
  words?: { open?: string; closed?: string };
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 560px. */
export function PerfumeBottle({ degrees, open, onTurn, onStopper, label, stopperLabel, words, className, style }: PerfumeBottleProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ open(v?: boolean): void; isOpen: boolean; destroy(): void } | null>(null);
  const calls = useRef({ onTurn, onStopper }); calls.current = { onTurn, onStopper };
  const first = useRef({ degrees: degrees ?? -28, open: open ?? false }), key = JSON.stringify({ label, stopperLabel, words });
  useEffect(() => {
    const el = box.current!, turn = (e: Event) => calls.current.onTurn?.((e as CustomEvent<{ degrees: number }>).detail.degrees), stop = (e: Event) => calls.current.onStopper?.((e as CustomEvent<{ open: boolean }>).detail.open);
    el.addEventListener('perfume-bottle:turn', turn); el.addEventListener('perfume-bottle:stopper', stop);
    api.current = mount(el, { ...first.current, ...JSON.parse(key) });
    return () => { el.removeEventListener('perfume-bottle:turn', turn); el.removeEventListener('perfume-bottle:stopper', stop); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { if (open !== undefined && api.current && api.current.isOpen !== open) api.current.open(open); }, [open]);
  return <div ref={box} className={className} style={{ height: 560, ...style }} />;
}
