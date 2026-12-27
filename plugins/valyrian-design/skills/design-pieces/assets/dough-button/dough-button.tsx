'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './dough-button.js';

export type DoughButtonProps = {
  /** The words on the piece. Also its accessible name. */
  label?: string;
  /** While your action runs. */
  busyLabel?: string;
  /** After it succeeds. */
  doneLabel?: string;
  /** If it rejects. */
  failedLabel?: string;
  /** Places the order; return a promise. */
  action?: () => unknown;
  /** Colour round the picture, read once. */
  stage?: string;
  /** How the picture meets the page. Read once. */
  edge?: 'fade' | 'hard';
  onEvent?: (name: 'press'|'done'|'fail') => void;
  className?: string; style?: CSSProperties;
};

/** A boule that takes a fingerprint and slowly gives it back. Fills the box it is given; the default height is 480px. */
export function DoughButton({ onEvent, className, style, action, label, busyLabel, doneLabel, failedLabel, stage, edge }: DoughButtonProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ update(o: object): void; destroy(): void } | null>(null);
  // callbacks change on every render, so the piece calls whatever is newest
  const call = useRef({ onEvent, action }); call.current = { onEvent, action };
  const given = JSON.parse(JSON.stringify({ label, busyLabel, doneLabel, failedLabel, stage, edge })) as object, key = JSON.stringify(given);
  useEffect(() => {
    const el = box.current!, say = (e: Event) => call.current.onEvent?.(e.type.split(':')[1] as never);
    el.addEventListener('dough-button:press', say);
    el.addEventListener('dough-button:done', say);
    el.addEventListener('dough-button:fail', say);
    api.current = mount(el, { ...given,
      action: call.current.action && ((...a: unknown[]) => (call.current.action as (...x: unknown[]) => unknown)?.(...a)),
    });
    return () => { el.removeEventListener('dough-button:press', say); el.removeEventListener('dough-button:done', say); el.removeEventListener('dough-button:fail', say); api.current?.destroy(); api.current = null; };
  }, [!!action]);
  useEffect(() => { api.current?.update(JSON.parse(key)); }, [key]);
  return <div ref={box} className={className} style={{ height: 480, ...style }} />;
}
