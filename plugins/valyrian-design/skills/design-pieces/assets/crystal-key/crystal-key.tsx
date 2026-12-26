'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './crystal-key.js';

export type CrystalKeyProps = {
  label?: string;
  onPress?: () => void;
  /** Stay down after a press and report aria-pressed. */
  toggle?: boolean;
  pressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  disabled?: boolean;
  sound?: boolean;
  words?: { on?: string; off?: string };
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 480px. */
export function CrystalKey({ onPress, onPressedChange, pressed, disabled = false, className, style, ...options }: CrystalKeyProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ pressed: boolean; disabled: boolean; destroy(): void } | null>(null);
  const calls = useRef({ onPress, onPressedChange }); calls.current = { onPress, onPressedChange };
  const now = useRef({ pressed, disabled }); now.current = { pressed: pressed ?? now.current.pressed, disabled };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, press = () => calls.current.onPress?.(), change = (e: Event) => { const v = (e as CustomEvent<{ pressed: boolean }>).detail.pressed; now.current.pressed = v; calls.current.onPressedChange?.(v); };
    el.addEventListener('crystal-key:press', press); el.addEventListener('crystal-key:change', change);
    api.current = mount(el, { ...JSON.parse(key), ...now.current });
    return () => { el.removeEventListener('crystal-key:press', press); el.removeEventListener('crystal-key:change', change); api.current?.destroy(); api.current = null; };
  }, [key]);
  useEffect(() => { if (api.current && pressed !== undefined) api.current.pressed = pressed; }, [pressed]);
  useEffect(() => { if (api.current) api.current.disabled = disabled; }, [disabled]);
  return <div ref={box} className={className} style={{ height: 480, ...style }} />;
}
