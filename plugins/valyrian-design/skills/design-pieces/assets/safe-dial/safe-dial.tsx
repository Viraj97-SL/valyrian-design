'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './safe-dial.js';

export type SafeDialProps = {
  /** Digits in the code, 1 to 8. */
  length?: number;
  /** Ask your server here. A code checked in the browser protects nothing. */
  verify?: (pin: string) => boolean | Promise<boolean>;
  label?: string;
  /** The small line on the brass plate. */
  note?: string;
  sound?: boolean;
  onUnlock?: () => void;
  onReject?: () => void;
  onLock?: () => void;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 560px. */
export function SafeDial({ length, verify, label, note, sound, onUnlock, onReject, onLock, className, style }: SafeDialProps) {
  const box = useRef<HTMLDivElement>(null);
  const calls = useRef({ verify, onUnlock, onReject, onLock });
  calls.current = { verify, onUnlock, onReject, onLock };

  useEffect(() => {
    const el = box.current!;
    const given = Object.fromEntries(Object.entries({ length, label, note, sound }).filter(([, v]) => v !== undefined));
    const safe = mount(el, { ...given, verify: (pin: string) => { if (!calls.current.verify) console.warn('SafeDial: pass verify, or no code will ever open it.'); return calls.current.verify?.(pin) ?? false; } });
    const unlock = () => calls.current.onUnlock?.(), reject = () => calls.current.onReject?.(), lock = () => calls.current.onLock?.();
    el.addEventListener('safe-dial:unlock', unlock);
    el.addEventListener('safe-dial:reject', reject);
    el.addEventListener('safe-dial:lock', lock);
    return () => {
      el.removeEventListener('safe-dial:unlock', unlock);
      el.removeEventListener('safe-dial:reject', reject);
      el.removeEventListener('safe-dial:lock', lock);
      safe.destroy();
    };
  }, [length, label, note, sound]);

  return <div ref={box} className={className} style={{ height: 560, ...style }} />;
}
