'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './carbon-copy.js';

export type CarbonCopyProps = {
  /** What goes to the clipboard. */
  code?: string;
  /** The small line above it. */
  hint?: string;
  /** On the button. */
  label?: string;
  /** After copying. */
  doneLabel?: string;
  /** If the browser refuses; the code is then selected. */
  failedLabel?: string;
  /** The paper sound. On by default. */
  sound?: boolean;
  /** Colour round the picture, read once. */
  stage?: string;
  /** How the picture meets the page. Read once. */
  edge?: 'fade' | 'hard';
  onEvent?: (name: 'copy'|'fail') => void;
  className?: string; style?: CSSProperties;
};

/** Copy a code; its carbon duplicate slides out. Fills the box it is given; the default height is 480px. */
export function CarbonCopy({ onEvent, className, style, code, hint, label, doneLabel, failedLabel, sound, stage, edge }: CarbonCopyProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ update(o: object): void; destroy(): void } | null>(null);
  // callbacks change on every render, so the piece calls whatever is newest
  const call = useRef({ onEvent }); call.current = { onEvent };
  const given = JSON.parse(JSON.stringify({ code, hint, label, doneLabel, failedLabel, sound, stage, edge })) as object, key = JSON.stringify(given);
  useEffect(() => {
    const el = box.current!, say = (e: Event) => call.current.onEvent?.(e.type.split(':')[1] as never);
    el.addEventListener('carbon-copy:copy', say);
    el.addEventListener('carbon-copy:fail', say);
    api.current = mount(el, { ...given,
    });
    return () => { el.removeEventListener('carbon-copy:copy', say); el.removeEventListener('carbon-copy:fail', say); api.current?.destroy(); api.current = null; };
  }, []);
  useEffect(() => { api.current?.update(JSON.parse(key)); }, [key]);
  return <div ref={box} className={className} style={{ height: 480, ...style }} />;
}
