'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { html, mount } from './choice-sets.js';

export type Choice = { value: string; label: string; note?: string; checked?: boolean; disabled?: boolean };
export type ChoiceGroup = {
  name: string; legend: string; options: Choice[];
  type?: 'checkbox' | 'radio'; help?: string; error?: string;
  required?: boolean; requiredWords?: string;
  /** Checkboxes only. Check it again on your server. */
  min?: number; minWords?: string;
  disabled?: boolean; readonly?: boolean;
  /** Words for a "choose all" box, shown with a mixed state. */
  all?: string;
};
export type ChoiceSetsProps = { groups: ChoiceGroup[]; family?: string; id?: string; onChange?: (values: Record<string, string[]>) => void; className?: string; style?: CSSProperties };

/** The server renders the plain fields, so the form works before any script runs. */
export function ChoiceSets({ onChange, className, style, ...options }: ChoiceSetsProps) {
  const host = useRef<HTMLDivElement>(null), heard = useRef(onChange);
  heard.current = onChange;
  const words = JSON.stringify(options);
  useEffect(() => {
    const node = host.current!;
    const listen = (e: Event) => heard.current?.((e as CustomEvent).detail.values);
    node.addEventListener('choice-sets:change', listen);
    const piece = mount(node, options);
    return () => { node.removeEventListener('choice-sets:change', listen); piece.destroy(); };
  }, [words]);
  return <div key={words} ref={host} className={className} style={style} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html(options) }} />;
}
