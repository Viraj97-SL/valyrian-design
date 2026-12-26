'use client';
// Added by valyrian-design: Obsidian Hold. The piece itself is in the served valyrian/obsidian-hold/ folder.
// The component from the library, with only its import of the runtime changed.
import { useEffect, useRef, type CSSProperties } from 'react';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mount: any;
/** Hands over the runtime once it has loaded. */
export const provide = (loaded: unknown) => { mount = loaded; };

export type ObsidianHoldState = 'idle' | 'holding' | 'done';
export interface ObsidianHoldApi { start(x?: number, z?: number): void; cancel(): void; reset(): void; setLabel(text: string): void; readonly progress: number; readonly state: ObsidianHoldState; readonly button: HTMLButtonElement; destroy(): void }
export interface ObsidianHoldProps {
  /** Cut into the stone in capitals. Longer labels break onto two lines. */
  label?: string; doneLabel?: string;
  /** Milliseconds to hold. Default 1700. */
  hold?: number;
  /** Milliseconds before the stone heals itself; 0 keeps it confirmed. */
  resetAfter?: number;
  onConfirm?: () => void; onCancel?: () => void; onProgress?: (progress: number) => void;
  className?: string; style?: CSSProperties;
}

/** Needs a parent with a size: it fills the box it is given. */
export function ObsidianHold({ onConfirm, onCancel, onProgress, className, style, label, ...options }: ObsidianHoldProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<ObsidianHoldApi | null>(null);
  const calls = useRef({ onConfirm, onCancel, onProgress }); calls.current = { onConfirm, onCancel, onProgress };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = host.current!, slab: ObsidianHoldApi = mount(el, { ...options, ...(label ? { label } : {}), onConfirm: () => calls.current.onConfirm?.() });
    api.current = slab;
    const cancel = () => calls.current.onCancel?.(), step = (e: Event) => calls.current.onProgress?.((e as CustomEvent<number>).detail);
    el.addEventListener('obsidian-hold:cancel', cancel); el.addEventListener('obsidian-hold:progress', step);
    return () => { el.removeEventListener('obsidian-hold:cancel', cancel); el.removeEventListener('obsidian-hold:progress', step); slab.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => { if (label) api.current?.setLabel(label); }, [label]);
  return <div ref={host} className={className} style={{ position: 'relative', width: '100%', height: '100%', ...style }} />;
}
