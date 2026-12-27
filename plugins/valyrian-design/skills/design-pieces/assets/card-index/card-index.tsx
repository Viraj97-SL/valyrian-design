'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './card-index.js';

export interface CardIndexItem { id?: string; question: string; answer: string; tab?: string }
export interface CardIndexProps {
  /** Answers are plain text; a blank line starts a new paragraph. */
  items: CardIndexItem[];
  /** The label on the box. */
  label?: string;
  searchLabel?: string;
  /** The id of the card open at the start, or false for none. */
  open?: string | false;
  /** false leaves the address bar alone. */
  hash?: boolean;
  /** count, none, pick, back. */
  words?: Record<string, string>;
  onOpen?: (id: string) => void;
  className?: string; style?: CSSProperties;
}

/** For pages that must read without JavaScript, render your own <details> and call mount() on them instead. */
export function CardIndex({ onOpen, className, style, ...options }: CardIndexProps) {
  const host = useRef<HTMLDivElement>(null), call = useRef(onOpen); call.current = onOpen;
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = host.current!, told = (e: Event) => call.current?.((e as CustomEvent<{ id: string }>).detail.id);
    el.addEventListener('card-index:open', told);
    // React keeps the host; the module gets a child of its own to rebuild
    const inner = document.createElement('div'); el.append(inner);
    const api = mount(inner, options);
    return () => { el.removeEventListener('card-index:open', told); api.destroy(); inner.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return <div ref={host} className={className} style={style} />;
}
