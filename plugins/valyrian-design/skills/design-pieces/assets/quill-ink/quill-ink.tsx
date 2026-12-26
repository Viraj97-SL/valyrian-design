'use client';
import { useEffect, useRef, type CSSProperties, type Ref, useImperativeHandle } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './quill-ink.js';

export interface QuillInkApi {
  readonly isEmpty: boolean;
  /** Each stroke is a list of [x, y, half-width] on a 3.2 by 2 sheet. */
  readonly strokes: [number, number, number][][];
  undo(): void; clear(): void;
  /** Sign with a typed name. */
  type(name: string): Promise<void>;
  toSVG(): string; toPNG(options?: { scale?: number; background?: string | null }): Promise<Blob>;
  destroy(): void;
}
export interface QuillInkProps {
  label?: string;
  /** Form field name; the hidden field holds the signature as an SVG data address. */
  name?: string;
  /** Ink colour as hex. */
  ink?: string;
  /** Nib width, 1 is normal. */
  width?: number;
  /** Show the row of buttons. */
  tools?: boolean;
  fileName?: string;
  words?: Partial<Record<'undo' | 'clear' | 'svg' | 'png' | 'type' | 'draw' | 'yourName' | 'save', string>>;
  onChange?: (state: { empty: boolean; typed: string }, pad: QuillInkApi) => void;
  ref?: Ref<QuillInkApi | null>;
  className?: string; style?: CSSProperties;
}

/** Needs a parent with a size: it fills the box it is given. Changing an option starts a fresh sheet. */
export function QuillInk({ onChange, ref, className, style, ...options }: QuillInkProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<QuillInkApi | null>(null), call = useRef(onChange); call.current = onChange;
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = host.current!, pad: QuillInkApi = mount(el, options); api.current = pad;
    const tell = (e: Event) => call.current?.((e as CustomEvent<{ empty: boolean; typed: string }>).detail, pad);
    el.addEventListener('quill-ink:change', tell);
    return () => { el.removeEventListener('quill-ink:change', tell); pad.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useImperativeHandle(ref, () => api.current as QuillInkApi, [key]);
  return <div ref={host} className={className} style={{ position: 'relative', width: '100%', height: '100%', ...style }} />;
}
