'use client';
import { useEffect, useRef } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './brass-bell.js';

export type BrassBellProps = {
  label?: string;
  sent?: string;
  /** Milliseconds before the note goes back to the label. 0 keeps it. */
  hold?: number;
  sound?: boolean;
  /** Send the request here. Return a string, or a promise of one, to show it as the reply. */
  onRing?: (count: number) => void | string | Promise<void | string>;
  className?: string;
  style?: React.CSSProperties;
};

export function BrassBell({ label, sent, hold, sound, onRing, className, style }: BrassBellProps) {
  const host = useRef<HTMLDivElement>(null);
  const heard = useRef(onRing);
  heard.current = onRing;

  useEffect(() => {
    const el = host.current!;
    const given = Object.fromEntries(Object.entries({ label, sent, hold, sound }).filter(([, v]) => v !== undefined));
    const bell = mount(el, given);
    let alive = true;
    const ring = async (e: Event) => {
      try {
        const reply = await heard.current?.((e as CustomEvent<{ count: number }>).detail.count);
        if (alive && reply) bell.reply(reply);
      } catch {
        if (alive) bell.reply('Not sent. Please ring again.');
      }
    };
    el.addEventListener('brass-bell:ring', ring);
    return () => {
      alive = false;
      el.removeEventListener('brass-bell:ring', ring);
      bell.destroy();
    };
  }, [label, sent, hold, sound]);

  return <div ref={host} className={className} style={{ height: 520, ...style }} />;
}
