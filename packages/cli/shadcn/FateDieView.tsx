'use client';
// Added by valyrian-design: Fate die. The piece itself is in the served valyrian/fate-die/ folder.
// The component from the library, with only its import of the runtime changed.
import { useEffect, useImperativeHandle, useRef, type CSSProperties, type Ref } from 'react';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mount: any;
/** Hands over the runtime once it has loaded. */
export const provide = (loaded: unknown) => { mount = loaded; };

export type FateDieHandle = { throw(): void; readonly value: number | null };
export type FateDieProps = {
  label?: string;
  touchAction?: CSSProperties['touchAction'];
  onThrow?: () => void;
  /** Called with 1 to 20 once the die lies still. */
  onSettle?: (value: number) => void;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<FateDieHandle>;
};

/** Give the wrapper a height; the tray fits itself inside. */
export function FateDie({ label, touchAction, onThrow, onSettle, className, style, ref }: FateDieProps) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<(FateDieHandle & { destroy(): void }) | null>(null);
  const calls = useRef({ onThrow, onSettle });
  calls.current = { onThrow, onSettle };

  useEffect(() => {
    const el = box.current!;
    const thrown = () => calls.current.onThrow?.();
    const settle = (e: Event) => calls.current.onSettle?.((e as CustomEvent<{ value: number }>).detail.value);
    el.addEventListener('throw', thrown);
    el.addEventListener('settle', settle);
    api.current = mount(el, { label, touchAction });
    return () => {
      el.removeEventListener('throw', thrown);
      el.removeEventListener('settle', settle);
      api.current?.destroy();
      api.current = null;
    };
  }, [label, touchAction]);

  useImperativeHandle(ref, () => ({
    throw: () => api.current?.throw(),
    get value() { return api.current?.value ?? null; },
  }), []);

  return <div ref={box} className={className} style={{ height: 560, ...style }} />;
}
