'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './post-slot.js';

export type Card = { jobs: string[]; place: string; email: string };
export type PostSlotProps = {
  headline?: string;
  reason?: string;
  doubt?: string;
  /** The jobs that can be ticked. */
  choices: string[];
  closed?: string;
  labels?: Record<string, string>;
  /** Deliver the card. Throw to bring it back with the words kept. */
  onSend?: (card: Card) => unknown | Promise<unknown>;
  className?: string;
  style?: CSSProperties;
};

export function PostSlot({ onSend, className, style, ...options }: PostSlotProps) {
  const host = useRef<HTMLDivElement>(null);
  const send = useRef(onSend);
  send.current = onSend;
  const words = JSON.stringify(options);
  const connected = Boolean(onSend);
  useEffect(() => {
    const slot = mount(host.current!, { ...options, onSend: connected ? (c: Card) => send.current!(c) : undefined });
    return () => slot.destroy();
  }, [words, connected]);

  return <div ref={host} className={className} style={style} />;
}
