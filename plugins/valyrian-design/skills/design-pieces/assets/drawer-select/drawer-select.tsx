'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './drawer-select.js';

export type DrawerOption = string | { value: string; label: string; disabled?: boolean };
export type DrawerSelectProps = {
  id?: string; name?: string; label?: string; help?: string; error?: string;
  required?: boolean; disabled?: boolean; readonly?: boolean;
  options: DrawerOption[]; value?: string | string[]; multiple?: boolean; max?: number; filter?: boolean; native?: boolean;
  placeholder?: string; requiredWords?: string;
  onChange?: (values: string[]) => void;
  className?: string; style?: CSSProperties;
};

/** For a form that must work before any script runs, put html(options) from the module in your server's page. */
export function DrawerSelect({ onChange, className, style, ...options }: DrawerSelectProps) {
  const host = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange); onChangeRef.current = onChange;
  const words = JSON.stringify(options);
  useEffect(() => {
    const node = host.current!, off = new AbortController();
    node.addEventListener('drawer-select:change', (e) => onChangeRef.current?.((e as CustomEvent).detail.values), { signal: off.signal });
    const piece = mount(node, { ...options });
    return () => { off.abort(); piece.destroy(); };
  }, [words]);
  return <div key={words} ref={host} className={className} style={style} />;
}
