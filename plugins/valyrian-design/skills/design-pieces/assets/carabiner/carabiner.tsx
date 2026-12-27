'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './carabiner.js';

export type CarabinerProps = {
  /** The words on the piece. Also its accessible name. */
  label?: string;
  /** While your action runs. */
  busyLabel?: string;
  /** After it succeeds. */
  doneLabel?: string;
  /** If it rejects. */
  failedLabel?: string;
  /** Saves the change; return a promise. If it rejects the item comes back out. */
  action?: (inPack: boolean) => unknown;
  /** Colour round the picture, read once. */
  stage?: string;
  /** How the picture meets the page. Read once. */
  edge?: 'fade' | 'hard';
  onEvent?: (name: 'add'|'remove'|'snap'|'done'|'fail') => void;
  className?: string; style?: CSSProperties;
};

/** Add to pack: the gate opens, the item drops in, the gate snaps shut. Fills the box it is given; the default height is 480px. */
export function Carabiner({ onEvent, className, style, action, label, busyLabel, doneLabel, failedLabel, stage, edge }: CarabinerProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ update(o: object): void; destroy(): void } | null>(null);
  // callbacks change on every render, so the piece calls whatever is newest
  const call = useRef({ onEvent, action }); call.current = { onEvent, action };
  const given = JSON.parse(JSON.stringify({ label, busyLabel, doneLabel, failedLabel, stage, edge })) as object, key = JSON.stringify(given);
  useEffect(() => {
    const el = box.current!, say = (e: Event) => call.current.onEvent?.(e.type.split(':')[1] as never);
    el.addEventListener('carabiner:add', say);
    el.addEventListener('carabiner:remove', say);
    el.addEventListener('carabiner:snap', say);
    el.addEventListener('carabiner:done', say);
    el.addEventListener('carabiner:fail', say);
    api.current = mount(el, { ...given,
      action: call.current.action && ((...a: unknown[]) => (call.current.action as (...x: unknown[]) => unknown)?.(...a)),
    });
    return () => { el.removeEventListener('carabiner:add', say); el.removeEventListener('carabiner:remove', say); el.removeEventListener('carabiner:snap', say); el.removeEventListener('carabiner:done', say); el.removeEventListener('carabiner:fail', say); api.current?.destroy(); api.current = null; };
  }, [!!action]);
  useEffect(() => { api.current?.update(JSON.parse(key)); }, [key]);
  return <div ref={box} className={className} style={{ height: 480, ...style }} />;
}
