'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './hero-joiner-bench.js';

export type BenchTool = { id: 'plane' | 'mallet' | 'chisel' | 'square' | 'rule'; name: string; service: string; text: string; photo: string; alt: string };
export type HeroJoinerBenchProps = {
  brand?: string;
  trade?: string;
  nav?: { label: string; href: string }[];
  heading?: string;
  /** One for each tool in the picture. */
  tools?: BenchTool[];
  selected?: BenchTool['id'];
  /** {id} becomes the tool's id. */
  ask?: { label: string; href: string };
  note?: string;
  /** Folder your own pictures are served from, ending in a slash. */
  base?: string;
  onChange?: (tool: BenchTool) => void;
  onAsk?: (tool: BenchTool) => void;
  className?: string;
  style?: CSSProperties;
};

/** Fills the box it is given; the default height is the screen. */
export function HeroJoinerBench({ onChange, onAsk, className, style, ...options }: HeroJoinerBenchProps) {
  const box = useRef<HTMLDivElement>(null);
  const calls = useRef({ onChange, onAsk });
  calls.current = { onChange, onAsk };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!;
    const change = (e: Event) => calls.current.onChange?.((e as CustomEvent<BenchTool>).detail);
    const ask = (e: Event) => calls.current.onAsk?.((e as CustomEvent<BenchTool>).detail);
    el.addEventListener('hero-joiner-bench:change', change);
    el.addEventListener('hero-joiner-bench:ask', ask);
    const piece = mount(el, JSON.parse(key));
    return () => {
      el.removeEventListener('hero-joiner-bench:change', change);
      el.removeEventListener('hero-joiner-bench:ask', ask);
      piece.destroy();
    };
  }, [key]);
  return <div ref={box} className={className} style={{ height: '100svh', ...style }} />;
}
