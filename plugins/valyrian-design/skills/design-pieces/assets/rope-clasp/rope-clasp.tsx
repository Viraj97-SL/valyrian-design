'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './rope-clasp.js';

export type RopeClaspProps = {
  /** The words on the piece. Also its accessible name. */
  label?: string;
  /** While your action runs. */
  busyLabel?: string;
  /** After it succeeds. */
  doneLabel?: string;
  /** If it rejects. */
  failedLabel?: string;
  /** Sends the request; return a promise. Without it nothing is claimed to be sent. */
  action?: () => unknown;
  /** Colour round the picture, read once. */
  stage?: string;
  /** How the picture meets the page. Read once. */
  edge?: 'fade' | 'hard';
  onEvent?: (name: 'unhook'|'hook'|'done'|'fail') => void;
  className?: string; style?: CSSProperties;
};

/** A velvet rope you unhook to ask for an invitation. Fills the box it is given; the default height is 480px. */
export function RopeClasp({ onEvent, className, style, action, label, busyLabel, doneLabel, failedLabel, stage, edge }: RopeClaspProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ update(o: object): void; destroy(): void } | null>(null);
  // callbacks change on every render, so the piece calls whatever is newest
  const call = useRef({ onEvent, action }); call.current = { onEvent, action };
  const given = JSON.parse(JSON.stringify({ label, busyLabel, doneLabel, failedLabel, stage, edge })) as object, key = JSON.stringify(given);
  useEffect(() => {
    const el = box.current!, say = (e: Event) => call.current.onEvent?.(e.type.split(':')[1] as never);
    el.addEventListener('rope-clasp:unhook', say);
    el.addEventListener('rope-clasp:hook', say);
    el.addEventListener('rope-clasp:done', say);
    el.addEventListener('rope-clasp:fail', say);
    api.current = mount(el, { ...given,
      action: call.current.action && ((...a: unknown[]) => (call.current.action as (...x: unknown[]) => unknown)?.(...a)),
    });
    return () => { el.removeEventListener('rope-clasp:unhook', say); el.removeEventListener('rope-clasp:hook', say); el.removeEventListener('rope-clasp:done', say); el.removeEventListener('rope-clasp:fail', say); api.current?.destroy(); api.current = null; };
  }, [!!action]);
  useEffect(() => { api.current?.update(JSON.parse(key)); }, [key]);
  return <div ref={box} className={className} style={{ height: 480, ...style }} />;
}
