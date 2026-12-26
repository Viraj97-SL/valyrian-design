import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './studio-fader.js';

export type DeskPart = 'fader' | 'knob';
export type DeskControl = { label?: string; min?: number; max?: number; step?: number; value?: number; unit?: string; marks?: string[]; /** A notch in the middle of its travel. */ detent?: boolean };
export type StudioFaderProps = {
  fader?: DeskControl; knob?: DeskControl;
  /** Controlled values. Leave out to let the desk keep its own. */
  values?: Partial<Record<DeskPart, number>>;
  /** What the needle shows, 0 to 1, asked for on every frame. Without it the needle follows the fader. */
  level?: (seconds: number) => number;
  title?: string; lamp?: string; sound?: boolean;
  /** While it moves. */
  onInput?: (name: DeskPart, value: number) => void;
  /** When it has come to rest. */
  onChange?: (name: DeskPart, value: number) => void;
  /** 'fade' dissolves the photograph into the page. It suits pages close in tone to the picture. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
};
type Api = { value(n: DeskPart): number; set(n: DeskPart, v: number): void; destroy(): void };

/** Fills the box it is given; the default height is 560px. */
export function StudioFader({ values, level, onInput, onChange, className, style, ...options }: StudioFaderProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const calls = useRef({ onInput, onChange, level }); calls.current = { onInput, onChange, level };
  const key = JSON.stringify(options), metered = !!level;
  useEffect(() => {
    const el = box.current!, tell = (n: 'onInput' | 'onChange') => (e: Event) => { const d = (e as CustomEvent<{ name: DeskPart; value: number }>).detail; calls.current[n]?.(d.name, d.value); }, input = tell('onInput'), change = tell('onChange');
    el.addEventListener('studio-fader:input', input); el.addEventListener('studio-fader:change', change);
    api.current = mount(el, { ...JSON.parse(key), level: metered ? (t: number) => calls.current.level?.(t) ?? 0 : null });
    return () => { el.removeEventListener('studio-fader:input', input); el.removeEventListener('studio-fader:change', change); api.current?.destroy(); api.current = null; };
  }, [key, metered]);
  const { fader, knob } = values ?? {};
  useEffect(() => { const a = api.current; if (!a) return; if (fader !== undefined && a.value('fader') !== fader) a.set('fader', fader); if (knob !== undefined && a.value('knob') !== knob) a.set('knob', knob); }, [fader, knob]);
  return <div ref={box} className={className} style={{ height: 560, ...style }} />;
}
