'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './run-timeline.js';

/** A plain span or an OpenTelemetry one (spanId, startTimeUnixNano, attributes as a key and value list). */
export type RunSpan = Record<string, unknown>;
export type RunTimelineProps = {
  /** A list of spans, or a whole OTLP/JSON export. Times in milliseconds or ISO strings for plain spans. */
  spans: RunSpan[] | { resourceSpans: unknown[] };
  title?: string;
  subtitle?: string;
  /** Where the replay runner stands, in milliseconds from the first span. Left out: the end. */
  at?: number;
  /** Any CSS colour for the surface behind the sheet. */
  stage?: string;
  onSeek?: (e: { time: number }) => void;
  onSelect?: (e: { id: string }) => void;
  className?: string; style?: CSSProperties;
};

export function RunTimeline({ spans, title, subtitle, at, onSeek, onSelect, className, style, ...options }: RunTimelineProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ update(d: unknown): void; destroy(): void } | null>(null);
  const calls = useRef({ onSeek, onSelect }); calls.current = { onSeek, onSelect };
  const key = JSON.stringify(options), data = JSON.stringify({ spans, title, subtitle, at }), shown = useRef('');
  useEffect(() => {
    const el = box.current!;
    const seek = (e: Event) => calls.current.onSeek?.((e as CustomEvent).detail), select = (e: Event) => calls.current.onSelect?.((e as CustomEvent).detail);
    el.addEventListener('run-timeline:seek', seek); el.addEventListener('run-timeline:select', select);
    shown.current = data; api.current = mount(el, { ...JSON.parse(key), ...JSON.parse(data) });
    return () => { el.removeEventListener('run-timeline:seek', seek); el.removeEventListener('run-timeline:select', select); api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- new spans are handed over below, without a remount
  }, [key]);
  useEffect(() => { if (shown.current !== data) { shown.current = data; api.current?.update(JSON.parse(data)); } }, [data]);
  return <div ref={box} className={className} style={{ minHeight: 620, ...style }} />;
}
