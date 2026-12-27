'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './checked-sources.js';

export type Citation = { document?: string | number; quote?: string; start?: number; label?: string; cited_text?: string; document_index?: number; start_char_index?: number };
export type Claim = { text: string; citations?: Citation[] };
export type SourceDocument = { id?: string; title: string; name?: string; page?: string; text: string };
export type ClaimStatus = 'exact' | 'close' | 'absent' | 'none';
export type CheckedSourcesProps = {
  /** The answer, one claim at a time, each with the passages the model says support it. */
  claims: Claim[];
  /** The documents as plain text. PDF files are not read: extract their text first. */
  documents: SourceDocument[];
  question?: string;
  /** The claim chosen at the start. */
  selected?: number;
  /** Replaces any of the built-in words, such as { exact: 'Found' }. */
  labels?: Record<string, string>;
  /** Any CSS colour for the surface behind the sheets. */
  stage?: string;
  onSelect?: (e: { index: number; status: ClaimStatus }) => void;
  onChecked?: (e: { results: { status: ClaimStatus }[] }) => void;
  className?: string; style?: CSSProperties;
};

export function CheckedSources({ claims, documents, question, selected, onSelect, onChecked, className, style, ...options }: CheckedSourcesProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ update(d: unknown): void; destroy(): void } | null>(null);
  const calls = useRef({ onSelect, onChecked }); calls.current = { onSelect, onChecked };
  const key = JSON.stringify(options), data = JSON.stringify({ claims, documents, question, selected }), shown = useRef('');
  useEffect(() => {
    const el = box.current!;
    const select = (e: Event) => calls.current.onSelect?.((e as CustomEvent).detail), checked = (e: Event) => calls.current.onChecked?.((e as CustomEvent).detail);
    el.addEventListener('checked-sources:select', select); el.addEventListener('checked-sources:checked', checked);
    shown.current = data; api.current = mount(el, { ...JSON.parse(key), ...JSON.parse(data) });
    return () => { el.removeEventListener('checked-sources:select', select); el.removeEventListener('checked-sources:checked', checked); api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- new data is handed over below, without a remount
  }, [key]);
  useEffect(() => { if (shown.current !== data) { shown.current = data; api.current?.update(JSON.parse(data)); } }, [data]);
  return <div ref={box} className={className} style={{ minHeight: 640, ...style }} />;
}
