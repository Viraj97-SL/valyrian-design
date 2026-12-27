'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './queue-ticket.js';

export type Ticket = { number: number | string; note?: string };
export type QueueTicketProps = {
  headline?: string;
  reason?: string;
  doubt?: string;
  closed?: string;
  labels?: Record<string, string>;
  /** Add the person to your list and return their number. Throw to show the error. */
  onTake?: () => Ticket | number | string | Promise<Ticket | number | string>;
  className?: string;
  style?: CSSProperties;
};

export function QueueTicket({ onTake, className, style, ...options }: QueueTicketProps) {
  const host = useRef<HTMLDivElement>(null);
  const take = useRef(onTake);
  take.current = onTake;
  const words = JSON.stringify(options);
  const connected = Boolean(onTake);
  useEffect(() => {
    const queue = mount(host.current!, { ...options, onTake: connected ? () => take.current!() : undefined });
    return () => queue.destroy();
  }, [words, connected]);

  return <div ref={host} className={className} style={style} />;
}
