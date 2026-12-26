'use client';
// Added by valyrian-design: Astrolabe. The piece itself is in the served valyrian/astrolabe/ folder.
// The component from the library, with only its import of the runtime changed.
import { useEffect, useImperativeHandle, useRef, type CSSProperties, type Ref } from 'react';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mount: any;
/** Hands over the runtime once it has loaded. */
export const provide = (loaded: unknown) => { mount = loaded; };

export type RingId = 'meridian' | 'heaven' | 'hours' | 'moon';
export type Turn = { ring: RingId; angle: number; speed: number };
export type AstrolabeHandle = { flick(ring: RingId, speed: number): void; angles(): Record<RingId, number> };
export type AstrolabeProps = {
  label?: string;
  touchAction?: CSSProperties['touchAction'];
  onTurn?: (t: Turn) => void;
  onSettle?: (angles: Record<RingId, number>) => void;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<AstrolabeHandle>;
};

/** Give the wrapper a height; the instrument fits itself inside. */
export function Astrolabe({ label, touchAction, onTurn, onSettle, className, style, ref }: AstrolabeProps) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<(AstrolabeHandle & { destroy(): void }) | null>(null);
  const calls = useRef({ onTurn, onSettle });
  calls.current = { onTurn, onSettle };

  useEffect(() => {
    const el = box.current!;
    const turn = (e: Event) => calls.current.onTurn?.((e as CustomEvent<Turn>).detail);
    const settle = (e: Event) => calls.current.onSettle?.((e as CustomEvent).detail.angles);
    el.addEventListener('turn', turn);
    el.addEventListener('settle', settle);
    api.current = mount(el, { label, touchAction });
    return () => {
      el.removeEventListener('turn', turn);
      el.removeEventListener('settle', settle);
      api.current?.destroy();
      api.current = null;
    };
  }, [label, touchAction]);

  useImperativeHandle(ref, () => ({
    flick: (ring, speed) => api.current?.flick(ring, speed),
    angles: () => api.current!.angles(),
  }), []);

  return <div ref={box} className={className} style={{ height: 560, ...style }} />;
}
