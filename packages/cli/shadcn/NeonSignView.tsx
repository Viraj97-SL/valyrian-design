'use client';
// Added by valyrian-design: Neon sign. The piece itself is in the served valyrian/neon-sign/ folder.
// The component from the library, with only its import of the runtime changed.
import { useEffect, useRef, type CSSProperties } from 'react';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mount: any;
/** Hands over the runtime once it has loaded. */
export const provide = (loaded: unknown) => { mount = loaded; };

export type NeonSignProps = {
  /** A few short words. Lines break by themselves, or where you put \n. */
  text: string;
  /** Lit or not. Left out, the sign keeps its own state and starts lit. */
  on?: boolean;
  /** Gas and tiles, as #rrggbb. */
  color?: string; tile?: string;
  /** Name for screen readers. Default: "Neon sign: " and the words. */
  label?: string;
  onChange?: (on: boolean) => void;
  className?: string; style?: CSSProperties;
};
type Api = { on: boolean; toggle(to?: boolean): void; setText(text: string): void; destroy(): void };

/** Fills the box it is given; the default height is 520px. */
export function NeonSign({ text, on, color, tile, label, onChange, className, style }: NeonSignProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null), call = useRef(onChange), quiet = useRef(false), shown = useRef(text); call.current = onChange;
  useEffect(() => {
    const el = box.current!, change = (e: Event) => { if (!quiet.current) call.current?.((e as CustomEvent<{ on: boolean }>).detail.on); };
    el.addEventListener('neon-sign:change', change); shown.current = text;
    api.current = mount(el, { text, on: on ?? true, ...(color && { color }), ...(tile && { tile }), ...(label && { label }) }) as Api;
    return () => { el.removeEventListener('neon-sign:change', change); api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- words and state are handed over below, without a remount
  }, [color, tile, label]);
  useEffect(() => { if (shown.current !== text) { shown.current = text; api.current?.setText(text); } }, [text]);
  useEffect(() => { if (on != null) { quiet.current = true; api.current?.toggle(on); quiet.current = false; } }, [on]);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
