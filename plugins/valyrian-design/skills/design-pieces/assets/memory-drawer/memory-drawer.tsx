'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './memory-drawer.js';

export type MemoryNote = {
  id: string; text: string; group?: string;
  source?: { quote: string; date?: string; kind?: 'said' | 'inferred' };
  paused?: boolean; used?: boolean; conflictsWith?: string; tokens?: number; correctedFrom?: string;
};
export type MemoryDrawerProps = {
  notes: MemoryNote[];
  /** Each may return a promise. If it fails, the drawer puts the note back and says so. */
  save?: (id: string, text: string) => unknown;
  pause?: (id: string, paused: boolean) => unknown;
  forget?: (id: string) => unknown;
  /** Puts a forgotten note back. With `forget` but no `restore`, no undo is offered. */
  restore?: (note: MemoryNote) => unknown;
  empty?: () => unknown;
  title?: string; label?: string;
  /** What forgetting does and does not do on your service. Say what is true. */
  forgetting?: string;
  closable?: boolean;
  stage?: string;
  onClose?: () => void;
  onChange?: (e: { notes: MemoryNote[] }) => void;
  className?: string; style?: CSSProperties;
};

export function MemoryDrawer({ notes, save, pause, forget, restore, empty, onClose, onChange, className, style, ...options }: MemoryDrawerProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ update(d: unknown): void; destroy(): void } | null>(null);
  const calls = useRef({ save, pause, forget, restore, empty, onClose, onChange });
  calls.current = { save, pause, forget, restore, empty, onClose, onChange };
  const has = [save, pause, forget, restore, empty].map((f) => (f ? 1 : 0)).join('');
  const key = JSON.stringify(options), data = JSON.stringify(notes), shown = useRef('');
  useEffect(() => {
    const el = box.current!;
    const close = () => calls.current.onClose?.(), change = (e: Event) => calls.current.onChange?.((e as CustomEvent).detail);
    el.addEventListener('memory-drawer:close', close); el.addEventListener('memory-drawer:change', change);
    const pass = (name: 'save' | 'pause' | 'forget' | 'restore' | 'empty') => (calls.current[name] ? (...a: never[]) => (calls.current[name] as (...x: never[]) => unknown)(...a) : undefined);
    shown.current = data;
    api.current = mount(el, { ...JSON.parse(key), notes: JSON.parse(data), save: pass('save'), pause: pass('pause'), forget: pass('forget'), restore: pass('restore'), empty: pass('empty') });
    return () => { el.removeEventListener('memory-drawer:close', close); el.removeEventListener('memory-drawer:change', change); api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- new notes are handed over below, without a remount
  }, [key, has]);
  useEffect(() => { if (shown.current !== data) { shown.current = data; api.current?.update({ notes: JSON.parse(data) }); } }, [data]);
  return <div ref={box} className={className} style={{ minHeight: 640, ...style }} />;
}
