'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef, type CSSProperties } from 'react';
// @ts-expect-error plain ES module without type declarations
import { mount } from './crystal-ball.js';

export interface CrystalBallProps {
  /** The ball draws from this list and does not repeat itself until the list is used up. */
  answers?: string[];
  /** Or decide the answer yourself. The mist keeps turning until the promise settles. */
  answer?: (question: string) => string | Promise<string>;
  /** Accessible name of the button. */
  label?: string;
  /** Seconds an answer stays in the glass. */
  hold?: number;
  /** Colour of the answer, as #rrggbb. */
  glow?: string;
  /** Colour of the gathering mist, as #rrggbb. */
  mist?: string;
  /** CSS font family for the answer. */
  font?: string;
  /** Image shown when WebGL2 is not available. */
  fallback?: string;
  onAsk?: (question: string) => void;
  onAnswer?: (answer: string, question: string) => void;
  className?: string;
  style?: CSSProperties;
}

export interface CrystalBallHandle { ask(question?: string): Promise<string> }
interface CrystalBallApi extends CrystalBallHandle { destroy(): void }

export const CrystalBall = forwardRef<CrystalBallHandle, CrystalBallProps>(function CrystalBall({ answers, answer, label, hold, glow, mist, font, fallback, onAsk, onAnswer, className, style }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<CrystalBallApi | null>(null);
  const calls = useRef({ answer, onAsk, onAnswer });
  calls.current = { answer, onAsk, onAnswer };
  const list = answers?.join('\n'), custom = !!answer;

  useEffect(() => {
    const el = host.current!;
    const given = Object.fromEntries(Object.entries({ answers: list?.split('\n'), label, hold, glow, mist, font, fallback }).filter(([, v]) => v !== undefined));
    api.current = mount(el, { ...given, ...(custom && { answer: (q: string) => calls.current.answer!(q) }) });
    const ask = (e: Event) => calls.current.onAsk?.((e as CustomEvent).detail.question);
    const told = (e: Event) => { const d = (e as CustomEvent).detail; calls.current.onAnswer?.(d.answer, d.question); };
    el.addEventListener('ask', ask); el.addEventListener('answer', told);
    return () => { el.removeEventListener('ask', ask); el.removeEventListener('answer', told); api.current?.destroy(); api.current = null; };
  }, [list, custom, label, hold, glow, mist, font, fallback]);

  useImperativeHandle(ref, () => ({ ask: q => api.current?.ask(q) ?? Promise.resolve('') }), []);

  return <div ref={host} className={className} style={{ width: '100%', height: '100%', ...style }} />;
});
