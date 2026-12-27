'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './opening-picture.js';

export type OpeningPictureProps = {
  title?: string; text?: string; picture?: string; alt?: string;
  /** Shown as the picture opens. */
  after?: string;
  className?: string; style?: CSSProperties;
};
type Api = { destroy(): void };

export function OpeningPicture({ className, style, ...options }: OpeningPictureProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const latest = useRef(options), key = JSON.stringify(options);
  latest.current = options;
  useEffect(() => {
    const el = host.current!;
    api.current = mount(el, latest.current);
    return () => { api.current?.destroy(); api.current = null; };
  }, [key]);
  return <div ref={host} className={className} style={style} />;
}
