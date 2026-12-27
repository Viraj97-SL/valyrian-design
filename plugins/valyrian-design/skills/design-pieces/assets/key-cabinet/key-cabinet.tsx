'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './key-cabinet.js';

export type Room = { number: string | number; name?: string; detail?: string; price?: string; free?: boolean };
export type KeyCabinetProps = {
  /** `{count}` is replaced by the number of free rooms. */
  headline?: string;
  headlineOne?: string;
  headlineNone?: string;
  reason?: string;
  full?: string;
  doubt?: string;
  rooms: Room[];
  closed?: string;
  labels?: Record<string, string>;
  /** Make the booking. Throw to show the error and keep the key. */
  onBook?: (room: Room) => unknown | Promise<unknown>;
  className?: string;
  style?: CSSProperties;
};

export function KeyCabinet({ onBook, className, style, ...options }: KeyCabinetProps) {
  const host = useRef<HTMLDivElement>(null);
  const book = useRef(onBook);
  book.current = onBook;
  const words = JSON.stringify(options);
  const connected = Boolean(onBook);
  useEffect(() => {
    const cabinet = mount(host.current!, { ...options, onBook: connected ? (r: Room) => book.current!(r) : undefined });
    return () => cabinet.destroy();
  }, [words, connected]);

  return <div ref={host} className={className} style={style} />;
}
