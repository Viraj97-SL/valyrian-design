'use client';
import { useEffect, useRef } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './film-camera-dial.js';

export type FilmCameraDialValue = { value: string; index: number };

export type FilmCameraDialProps = {
  label?: string;
  /** Up to eight short strings, engraved on the dial in this order. */
  options?: string[];
  value?: string;
  /** Options engraved in red. */
  accent?: string[];
  sound?: boolean;
  onInput?: (detail: FilmCameraDialValue) => void;
  onChange?: (detail: FilmCameraDialValue) => void;
  className?: string;
  style?: React.CSSProperties;
};

export function FilmCameraDial({ label, options, value, accent, sound, onInput, onChange, className, style }: FilmCameraDialProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<ReturnType<typeof mount> | null>(null);
  const heard = useRef({ onInput, onChange });
  heard.current = { onInput, onChange };

  // The engraving is drawn once, so a new label or list of options mounts the camera again.
  const shape = JSON.stringify([label, options, accent, sound]);
  useEffect(() => {
    const el = host.current!;
    const given = Object.fromEntries(Object.entries({ label, options, value, accent, sound }).filter(([, v]) => v !== undefined));
    api.current = mount(el, given);
    const input = (e: Event) => heard.current.onInput?.((e as CustomEvent<FilmCameraDialValue>).detail);
    const change = (e: Event) => heard.current.onChange?.((e as CustomEvent<FilmCameraDialValue>).detail);
    el.addEventListener('film-camera-dial:input', input);
    el.addEventListener('film-camera-dial:change', change);
    return () => {
      el.removeEventListener('film-camera-dial:input', input);
      el.removeEventListener('film-camera-dial:change', change);
      api.current?.destroy();
    };
  }, [shape]);

  useEffect(() => {
    if (value !== undefined && api.current && api.current.value !== value) api.current.set(value);
  }, [value]);

  return <div ref={host} className={className} style={{ height: 520, ...style }} />;
}
