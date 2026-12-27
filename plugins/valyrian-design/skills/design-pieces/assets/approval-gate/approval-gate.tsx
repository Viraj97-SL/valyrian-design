'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './approval-gate.js';

export type Change = { id: string; ref?: string; about?: string; note?: string; field?: string; before: string | number; after: string | number };
export type ApprovalRequest = {
  /** With `version`, the key your server uses to refuse a second or an outdated answer. */
  id: string; version?: number | string;
  actor?: string; title: string; reason?: string; label?: string;
  expiresAt?: number | string; expiresIn?: number; createdAt?: number | string;
  columns?: { ref?: string; about?: string; note?: string };
  changes?: Change[];
  messages?: { to: string | string[]; subject?: string; body?: string }[];
  calls?: { tool: string; arguments?: unknown }[];
  /** Leave out to offer no "always". `covers` is shown in words; `scope` is what comes back to you. */
  always?: { covers: string; note?: string; scope?: unknown };
  reasons?: string[];
};
export type Decision = { id: string; version?: number | string; decision: 'allow_once' | 'allow_always' | 'refuse'; at: string; reason?: string; scope?: unknown };
export type ApprovalGateProps = {
  request: ApprovalRequest;
  /** Carry out the answer. Resolve { ok: false, message } or throw if it did not happen; { current } if the records moved. */
  decide?: (d: Decision) => Promise<void | { ok?: boolean; message?: string; current?: Record<string, string | number> }>;
  /** Ask your server for more time; resolve the new expiry. Without it no button is shown. */
  extend?: (seconds: number) => Promise<number | string>;
  /** The values as they are now, by change id. A difference holds the gate shut. */
  current?: Record<string, string | number>;
  stage?: string;
  onDecision?: (d: Decision) => void;
  onExpired?: (e: { id: string }) => void;
  onNewProposal?: (e: { id: string }) => void;
  className?: string; style?: CSSProperties;
};

export function ApprovalGate({ request, decide, extend, current, stage, onDecision, onExpired, onNewProposal, className, style }: ApprovalGateProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ update(d: unknown): void; setCurrent(v: unknown): void; destroy(): void } | null>(null);
  const calls = useRef({ decide, extend, onDecision, onExpired, onNewProposal }); calls.current = { decide, extend, onDecision, onExpired, onNewProposal };
  const data = JSON.stringify(request), now = JSON.stringify(current ?? {}), shown = useRef('');
  const has = { decide: !!decide, extend: !!extend };
  useEffect(() => {
    const el = box.current!;
    const on = (name: 'onDecision' | 'onExpired' | 'onNewProposal') => (e: Event) => calls.current[name]?.((e as CustomEvent).detail);
    const pairs = [['approval-gate:decision', on('onDecision')], ['approval-gate:expired', on('onExpired')], ['approval-gate:new-proposal', on('onNewProposal')]] as const;
    for (const [n, f] of pairs) el.addEventListener(n, f);
    shown.current = data;
    api.current = mount(el, { request: JSON.parse(data), current: JSON.parse(now), stage,
      decide: has.decide ? (d: Decision) => calls.current.decide!(d) : undefined,
      extend: has.extend ? (s: number) => calls.current.extend!(s) : undefined });
    return () => { for (const [n, f] of pairs) el.removeEventListener(n, f); api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new request is handed over below, without a remount
  }, [stage, has.decide, has.extend]);
  useEffect(() => { if (shown.current !== data) { shown.current = data; api.current?.update({ request: JSON.parse(data) }); } }, [data]);
  useEffect(() => { api.current?.setCurrent(JSON.parse(now)); }, [now]);
  return <div ref={box} className={className} style={{ minHeight: 640, ...style }} />;
}
