'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './gold-coin.js';

export type CoinSide = 'sun' | 'moon';
export type GoldCoinProps = {
  /** Controlled side. Leave out to let the coin keep its own. */
  value?: CoinSide;
  defaultValue?: CoinSide;
  /** Fires at once, as the coin leaves the stone. */
  onChange?: (value: CoinSide) => void;
  /** Fires when it lies still. */
  onSettle?: (value: CoinSide) => void;
  /** Read as a switch: off is the sun, on is the moon. */
  label?: string;
  labels?: Partial<Record<CoinSide, string>>;
  /** Let the toss decide instead of turning to the other side. */
  chance?: boolean;
  /** 'turn' is a short, quiet flip for everyday toggles. */
  motion?: 'toss' | 'turn';
  sound?: boolean;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 480px. */
export function GoldCoin({ value, defaultValue = 'sun', onChange, onSettle, className, style, ...options }: GoldCoinProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ value: CoinSide; set(v: CoinSide): void; destroy(): void } | null>(null);
  const calls = useRef({ onChange, onSettle }); calls.current = { onChange, onSettle };
  const side = useRef(value ?? defaultValue), key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, read = (e: Event) => (e as CustomEvent<{ value: CoinSide }>).detail.value;
    const change = (e: Event) => { side.current = read(e); calls.current.onChange?.(read(e)); }, settle = (e: Event) => calls.current.onSettle?.(read(e));
    el.addEventListener('gold-coin:change', change); el.addEventListener('gold-coin:settle', settle);
    api.current = mount(el, { ...JSON.parse(key), value: side.current });
    return () => { el.removeEventListener('gold-coin:change', change); el.removeEventListener('gold-coin:settle', settle); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { if (value && api.current && api.current.value !== value) api.current.set(value); }, [value]);
  return <div ref={box} className={className} style={{ height: 480, ...style }} />;
}
