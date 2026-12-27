'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './streaming-answer.js';

export type StreamingAnswerProps = {
  /** Finished turns shown above, read once when the component mounts. */
  turns?: { question?: string; answer?: string }[];
  /** For "Carry on": return the rest of the answer as an async iterable of strings. */
  onContinue?: (soFar: string, signal: AbortSignal) => AsyncIterable<string> | Promise<AsyncIterable<string>>;
  onStop?: (text: string) => void;
  onDone?: (text: string) => void;
  stage?: string;
  note?: string;
  label?: string; stopLabel?: string; carryOnLabel?: string; jumpLabel?: string; copyLabel?: string;
  className?: string; style?: CSSProperties;
};
/** Drive it through the ref: ask(question), then stream(source), or append(chunk) and done(). */
export type StreamingAnswerHandle = {
  ask(question: string): void;
  stream(source: AsyncIterable<string> | ((signal: AbortSignal) => AsyncIterable<string> | Promise<AsyncIterable<string>>)): Promise<void>;
  append(chunk: string): void;
  done(): void;
  fail(message?: string): void;
  stop(): void;
  clear(): void;
};
type Api = StreamingAnswerHandle & { destroy(): void };

export const StreamingAnswer = forwardRef<StreamingAnswerHandle, StreamingAnswerProps>(function StreamingAnswer(
  { turns, onContinue, onStop, onDone, className, style, ...rest }, ref) {
  const box = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const latest = useRef({ turns, onContinue, onStop, onDone }); latest.current = { turns, onContinue, onStop, onDone };
  const look = JSON.stringify(rest);
  useEffect(() => {
    const host = box.current!;
    const stopped = (e: Event) => latest.current.onStop?.((e as CustomEvent).detail.text);
    const finished = (e: Event) => latest.current.onDone?.((e as CustomEvent).detail.text);
    host.addEventListener('streaming-answer:stop', stopped);
    host.addEventListener('streaming-answer:done', finished);
    api.current = mount(host, {
      ...JSON.parse(look),
      turns: latest.current.turns ?? [],
      onContinue: latest.current.onContinue && ((soFar: string, signal: AbortSignal) => latest.current.onContinue!(soFar, signal)),
    });
    return () => {
      host.removeEventListener('streaming-answer:stop', stopped);
      host.removeEventListener('streaming-answer:done', finished);
      api.current?.destroy(); api.current = null;
    };
  }, [look]);
  useImperativeHandle(ref, () => ({
    ask: (q) => api.current?.ask(q),
    stream: (s) => api.current?.stream(s) ?? Promise.resolve(),
    append: (c) => api.current?.append(c),
    done: () => api.current?.done(),
    fail: (m) => api.current?.fail(m),
    stop: () => api.current?.stop(),
    clear: () => api.current?.clear(),
  }), []);
  return <div ref={box} className={className} style={{ height: 640, ...style }} />;
});
