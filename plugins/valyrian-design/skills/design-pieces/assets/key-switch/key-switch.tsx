import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './key-switch.js';

export type KeySwitchProps = {
  /** What is printed on the cap: a letter, a symbol or a short word. */
  legend?: string;
  /** A small second line. */
  note?: string;
  /** What the key does, read out by screen readers. Falls back to the note, then the legend. */
  label?: string;
  /** Keyboard shortcut that presses it, such as "Mod+K". Mod is Command on Apple machines, Control elsewhere. */
  shortcut?: string;
  /** Keep the browser from using the shortcut itself. */
  preventDefault?: boolean;
  capColor?: string; inkColor?: string; light?: string;
  disabled?: boolean;
  sound?: boolean;
  /** At the bump, while the key is still going down. */
  onPress?: (by: 'pointer' | 'key' | 'shortcut' | 'code') => void;
  onRelease?: () => void;
  /** 'fade' dissolves the photograph into the page. It suits pages close in tone to the picture. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 440px. */
export function KeySwitch({ onPress, onRelease, disabled = false, className, style, ...options }: KeySwitchProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ disabled: boolean; destroy(): void } | null>(null);
  const calls = useRef({ onPress, onRelease }); calls.current = { onPress, onRelease };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, press = (e: Event) => calls.current.onPress?.((e as CustomEvent).detail.by), release = () => calls.current.onRelease?.();
    el.addEventListener('key-switch:press', press); el.addEventListener('key-switch:release', release);
    api.current = mount(el, { ...JSON.parse(key), disabled });
    return () => { el.removeEventListener('key-switch:press', press); el.removeEventListener('key-switch:release', release); api.current?.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => { if (api.current) api.current.disabled = disabled; }, [disabled]);
  return <div ref={box} className={className} style={{ height: 440, ...style }} />;
}
