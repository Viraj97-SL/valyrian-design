'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './slip-undo.js';

export type SlipUndoProps = {
  /** What happened, such as "Autumn menu deleted". A new message lays down a new slip; empty shows nothing. */
  message: string;
  /** Change it to show the same message again. */
  id?: string | number;
  /** A toast at the corner of the page, or a scene that fills its box. */
  variant?: 'toast' | 'scene';
  /** {seconds} is filled in. */
  detail?: string;
  /** Milliseconds. Infinity never expires. */
  duration?: number;
  /** May return a promise; a rejection keeps the slip and offers another try. */
  onUndo?: () => void | Promise<unknown>;
  /** Make the change final here. */
  onExpire?: (info: { reason: 'time' | 'dismissed' | 'replaced' }) => void;
  undoLabel?: string; moreLabel?: string; closeLabel?: string; pausedLabel?: string;
  undoneMessage?: string; failedMessage?: string; retryLabel?: string; moreSaid?: string;
  stage?: string; edge?: 'fade';
  className?: string; style?: CSSProperties;
};
type Api = { show(next: object): void; destroy(): void };

export function SlipUndo({ message, id, onUndo, onExpire, className, style, ...rest }: SlipUndoProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const calls = useRef({ onUndo, onExpire }); calls.current = { onUndo, onExpire };
  const look = JSON.stringify(rest, (_, v) => (v === Infinity ? 'Infinity' : v));
  useEffect(() => {
    const options = JSON.parse(look, (_, v) => (v === 'Infinity' ? Infinity : v));
    api.current = mount(box.current!, { ...options, open: false });
    return () => { api.current?.destroy(); api.current = null; };
  }, [look]);
  useEffect(() => {
    if (!message) return;
    // each slip keeps the callbacks it was shown with, so a replaced one finishes its own delete
    const { onUndo, onExpire } = calls.current;
    api.current?.show({ message, onUndo, onExpire });
  }, [message, id, look]);
  return <div ref={box} className={className} style={rest.variant === 'scene' ? { display: 'grid', ...style } : style} />;
}
