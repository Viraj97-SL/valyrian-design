'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './instant-photo.js';

export type InstantPicture = { src: string; caption?: string; alt?: string };
export type InstantPhotoProps = {
  photos?: InstantPicture[];
  /** Which print lies on top when it mounts. */
  index?: number;
  /** Seconds to develop if nobody shakes it. */
  duration?: number;
  /** Start with every picture finished. */
  developed?: boolean;
  /** Font for the captions. */
  font?: string;
  labels?: Partial<Record<'shake' | 'next' | 'prev' | 'group' | 'developing', string>>;
  onChange?: (index: number) => void;
  onDeveloped?: (index: number) => void;
  /** Any CSS colour for the surface round the object. Lettering turns light or dark to suit it. */
  stage?: string;
  /** 'fade' dissolves the picture into the page, so there is no rectangle. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 560px. Pictures from other sites need CORS headers for the 3D version. */
export function InstantPhoto({ onChange, onDeveloped, className, style, ...options }: InstantPhotoProps) {
  const box = useRef<HTMLDivElement>(null), calls = useRef({ onChange, onDeveloped }); calls.current = { onChange, onDeveloped };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, read = (e: Event) => (e as CustomEvent<{ index: number }>).detail.index;
    const change = (e: Event) => calls.current.onChange?.(read(e)), done = (e: Event) => calls.current.onDeveloped?.(read(e));
    el.addEventListener('instant-photo:change', change); el.addEventListener('instant-photo:developed', done);
    const piece = mount(el, JSON.parse(key));
    return () => { el.removeEventListener('instant-photo:change', change); el.removeEventListener('instant-photo:developed', done); piece.destroy(); };
  }, [key]);
  return <div ref={box} className={className} style={{ height: 560, ...style }} />;
}
