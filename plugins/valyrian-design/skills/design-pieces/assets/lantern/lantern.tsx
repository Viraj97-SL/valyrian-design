'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, typed below
import { mount } from './lantern.js';

export interface LanternApi { toggle(): void; set(on: boolean): void; readonly checked: boolean; readonly button: HTMLButtonElement; destroy(): void }
export interface LanternProps {
  /** Accessible name of the switch. */
  label?: string;
  checked?: boolean; defaultChecked?: boolean;
  onChange?: (on: boolean) => void;
  className?: string; style?: CSSProperties;
}

/** Needs a parent with a size: it fills the box it is given. */
export function Lantern({ label, checked, defaultChecked = false, onChange, className, style }: LanternProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<LanternApi | null>(null);
  const change = useRef(onChange); change.current = onChange;
  const first = useRef(checked ?? defaultChecked);
  useEffect(() => {
    const lantern: LanternApi = mount(host.current!, { ...(label ? { label } : {}), checked: first.current, onChange: (on: boolean) => { first.current = on; change.current?.(on); } });
    api.current = lantern;
    return () => { lantern.destroy(); api.current = null; };
  }, [label]);
  useEffect(() => { if (checked !== undefined) api.current?.set(checked); }, [checked]);
  return <div ref={host} className={className} style={{ position: 'relative', width: '100%', height: '100%', ...style }} />;
}
