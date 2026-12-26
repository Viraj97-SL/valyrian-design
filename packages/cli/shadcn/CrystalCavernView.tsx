'use client';
// Added by valyrian-design: Crystal cavern. The piece itself is in the served valyrian/crystal-cavern/ folder.
// The component from the library, with only its import of the runtime changed.
import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mount: any;
/** Hands over the runtime once it has loaded. */
export const provide = (loaded: unknown) => { mount = loaded; };

type Linear = [number, number, number];

export interface CrystalCavernProps {
  /** true follows the page scroll; a ref follows that scrolling element. */
  scroll?: boolean | RefObject<HTMLElement | null>;
  /** Place along the flight, 0 to 1. Changes glide. Leave it out to let the cave drift by itself. */
  progress?: number;
  /** Colours in linear RGB: crystals near the entrance, crystals in the deep, and the visitor's light. */
  warm?: Linear;
  cool?: Linear;
  lamp?: Linear;
  /** Amount of mist; 1 is normal. */
  mist?: number;
  /** Strength of the light inside the crystals; 1 is normal. */
  glow?: number;
  /** Another number grows another cave. */
  seed?: number;
  paused?: boolean;
  /** Show the pause button. Keep it unless your page offers another way to stop the motion. */
  pausable?: boolean;
  pauseLabel?: string;
  /** Picture used when WebGL2 is missing. */
  fallback?: string;
  onPauseChange?: (paused: boolean) => void;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

interface CrystalCavernApi { progress: number; pause(): void; play(): void; readonly paused: boolean; destroy(): void }

export function CrystalCavern({ scroll = false, progress, paused, onPauseChange, className, style, children, ...look }: CrystalCavernProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<CrystalCavernApi | null>(null);
  const now = useRef({ progress, paused, onPauseChange });
  now.current = { progress, paused, onPauseChange };
  const key = JSON.stringify(look);
  const steered = progress !== undefined;

  useEffect(() => {
    const el = host.current!;
    const piece: CrystalCavernApi = mount(el, { scroll: typeof scroll === 'object' ? scroll.current : scroll, drift: !steered, progress: now.current.progress ?? 0, ...JSON.parse(key) });
    api.current = piece;
    if (now.current.paused) piece.pause();
    const change = (e: Event) => now.current.onPauseChange?.((e as CustomEvent).detail.paused);
    el.addEventListener('pausechange', change);
    return () => { el.removeEventListener('pausechange', change); piece.destroy(); api.current = null; };
  }, [scroll, steered, key]);

  useEffect(() => { if (progress !== undefined && api.current) api.current.progress = progress; }, [progress]);
  useEffect(() => { if (paused !== undefined) paused ? api.current?.pause() : api.current?.play(); }, [paused]);

  return <div className={className} style={{ position: 'relative', ...style }}><div ref={host} style={{ position: 'absolute', inset: 0 }} />{children}</div>;
}
