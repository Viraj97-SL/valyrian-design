'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './button-set.js';

export type ButtonFamily = 'glaze' | 'anod' | 'paper' | 'leather' | 'enamel' | 'rubber' | 'felt' | 'wood' | 'frost' | 'tin' | 'news' | 'resin' | 'matt' | 'ground' | 'plain';
export type ButtonState = 'rest' | 'busy' | 'done' | 'failed';
export type ButtonSpec = {
  label?: string;
  kind?: 'primary' | 'secondary' | 'quiet';
  /** A name from the built-in set, such as 'bag' or 'arrow', or your own path for a 24 by 24 box. */
  icon?: string; iconAfter?: string;
  /** Shows the icon only. The label is still the accessible name. */
  iconOnly?: boolean;
  /** Makes a link instead of a button. */
  href?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  pressed?: boolean;
  /** Return a promise to show busy, then done, or failed if it rejects. */
  action?: (event: Event) => unknown;
  /** Words for a state. Leave out to show a mark instead. */
  busyLabel?: string; doneLabel?: string; failedLabel?: string;
};
export type ButtonSetProps = ButtonSpec & {
  family?: ButtonFamily;
  size?: 'sm' | 'md' | 'lg';
  /** Several buttons as one group. */
  items?: ButtonSpec[];
  /** Sits the group in one tray of the material. */
  joined?: boolean;
  toggle?: 'single' | 'multi';
  /** Names the group for screen readers. */
  name?: string;
  onToggle?: (on: number[]) => void;
  /** Controlled state of the single button. */
  state?: ButtonState;
  className?: string; style?: CSSProperties;
};

/** As wide as its button. Its height is known before the pictures load. */
export function ButtonSet({ state, className, style, action, items, onToggle, ...rest }: ButtonSetProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ set(s: ButtonState, i?: number): void; update(o: object): void; destroy(): void } | null>(null);
  // callbacks change on every render, so the button calls whatever is newest
  const live = useRef({ action, items, onToggle }); live.current = { action, items, onToggle };
  const words = items?.map(({ action: _, ...item }) => item);
  const key = JSON.stringify({ ...rest, items: words });
  const shape = JSON.stringify([rest.joined, rest.toggle, !!rest.href, items?.length, !!action]);
  useEffect(() => {
    const options = { ...rest, state: undefined,
      action: live.current.action && ((e: Event) => live.current.action?.(e)),
      onToggle: (on: number[]) => live.current.onToggle?.(on),
      items: words?.map((item, i) => ({ ...item, action: live.current.items?.[i]?.action && ((e: Event) => live.current.items?.[i]?.action?.(e)) })) };
    api.current = mount(box.current!, options);
    return () => { api.current?.destroy(); api.current = null; };
  }, [shape]);
  useEffect(() => { const next = JSON.parse(key); if (!next.items) delete next.items; api.current?.update(next); }, [key]);
  useEffect(() => { if (state) api.current?.set(state); }, [state]);
  return <div ref={box} className={className} style={{ display: 'inline-block', minHeight: rest.size === 'lg' ? 56 : rest.size === 'sm' ? 36 : 44, ...style }} />;
}
