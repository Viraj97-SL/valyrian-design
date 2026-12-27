'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './stack-sheet.js';

export type StackSheetProps = {
  title: string;
  /** Words on the button that lifts the sheet, and a line on the top of the pile. */
  trigger?: string; note?: string;
  /** One string, or one string for each paragraph. */
  body?: string | string[];
  confirmLabel?: string; cancelLabel?: string; closeLabel?: string; busyLabel?: string; errorLabel?: string;
  /** Red confirm button, focus on cancel, and no closing by clicking outside. */
  danger?: boolean;
  /** Set false to stop a click outside from closing it. */
  dismissable?: boolean;
  /** Return a promise to keep the sheet up while you work. A rejection keeps it open and shows errorLabel. */
  onConfirm?: () => void | Promise<unknown>;
  onClose?: (result: 'confirm' | 'cancel') => void;
  /** Any CSS colour for the surface under the pile. Read when the piece is made. */
  stage?: string;
  className?: string; style?: CSSProperties;
};
type Api = { open(): void; close(): void; update(o: object): void; destroy(): void };

export function StackSheet({ onConfirm, onClose, className, style, ...options }: StackSheetProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const calls = useRef({ onConfirm, onClose }); calls.current = { onConfirm, onClose };
  const first = useRef(options), key = JSON.stringify(options);
  useEffect(() => {
    const el = host.current!, tell = (e: Event) => calls.current.onClose?.((e as CustomEvent<{ result: 'confirm' | 'cancel' }>).detail.result);
    el.addEventListener('stack-sheet:close', tell);
    api.current = mount(el, { ...first.current, onConfirm: () => calls.current.onConfirm?.() });
    return () => { el.removeEventListener('stack-sheet:close', tell); api.current?.destroy(); api.current = null; };
  }, []);
  useEffect(() => { api.current?.update(JSON.parse(key)); }, [key]);
  return <div ref={host} className={className} style={{ height: 420, ...style }} />;
}
