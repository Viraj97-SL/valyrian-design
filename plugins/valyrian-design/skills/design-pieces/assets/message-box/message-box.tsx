'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './message-box.js';

export type MessageModel = { id: string; name: string; contextWindow?: number; inputPerMillion?: number; outputPerMillion?: number };
export type Message = { text: string; files: File[]; model?: string; tokens: number; dropped: (string | number)[]; editOf: string | number | null };
export type MessageBoxProps = {
  /** Return a promise; a rejection puts the draft and files back. */
  onSend?: (message: Message) => void | Promise<unknown>;
  onStop?: () => void;
  /** True while an answer is arriving: Send becomes Stop. */
  busy?: boolean;
  /** Your models and your prices, per million tokens. Read when the component mounts. */
  models?: MessageModel[];
  /** The conversation so far, oldest first. */
  history?: { id?: string | number; label?: string; tokens: number }[];
  lastMessage?: { id: string | number; text: string };
  countTokens?: (text: string) => number;
  countFile?: (file: File) => number | Promise<number>;
  reserve?: number; maxFileBytes?: number; imageTokens?: number; currency?: string;
  showLast?: boolean; compact?: boolean; placeholder?: string; note?: string; stage?: string;
  className?: string; style?: CSSProperties;
};
export type MessageBoxHandle = { setValue(text: string): void; addFiles(files: Iterable<File>): void; edit(message?: { id: string | number; text: string }): void; focus(): void };
type Api = MessageBoxHandle & { setBusy(on: boolean): void; setHistory(history: unknown[]): void; destroy(): void };

export const MessageBox = forwardRef<MessageBoxHandle, MessageBoxProps>(function MessageBox(
  { onSend, onStop, busy, history, countTokens, countFile, className, style, ...rest }, ref) {
  const box = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const latest = useRef({ onSend, onStop, history, busy, countTokens, countFile });
  latest.current = { onSend, onStop, history, busy, countTokens, countFile };
  const look = JSON.stringify(rest);
  useEffect(() => {
    api.current = mount(box.current!, {
      ...JSON.parse(look),
      history: latest.current.history ?? [],
      countTokens: latest.current.countTokens,
      countFile: latest.current.countFile,
      onSend: (m: Message) => latest.current.onSend?.(m),
      onStop: () => latest.current.onStop?.(),
    });
    api.current!.setBusy(!!latest.current.busy);
    return () => { api.current?.destroy(); api.current = null; };
  }, [look]);
  useEffect(() => { api.current?.setBusy(!!busy); }, [busy]);
  useEffect(() => { if (history) api.current?.setHistory(history); }, [JSON.stringify(history)]);
  useImperativeHandle(ref, () => ({
    setValue: (t) => api.current?.setValue(t),
    addFiles: (f) => api.current?.addFiles(f),
    edit: (m) => api.current?.edit(m),
    focus: () => api.current?.focus(),
  }), []);
  return <div ref={box} className={className} style={{ display: 'grid', minHeight: 440, ...style }} />;
});
