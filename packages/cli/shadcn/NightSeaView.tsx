'use client';
// Added by valyrian-design: Night sea. The piece itself is in the served valyrian/night-sea/ folder.
// The component from the library, with only its import of the runtime changed.
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mount: any;
/** Hands over the runtime once it has loaded. */
export const provide = (loaded: unknown) => { mount = loaded; };

export interface NightSeaProps {
  /** 0 moonrise, .35 low moon, .7 high moon, 1 first light. Changes glide. */
  hour?: number;
  /** 0 calm to 1 storm. Changes glide. */
  weather?: number;
  /** Brightness of the living sparkle in the wake, 0 to turn it off. */
  glow?: number;
  /** Strength of the wake the pointer leaves. */
  wake?: number;
  /** Where the moon stands, in radians from the middle. */
  moonSide?: number;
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

interface NightSeaApi { hour: number; weather: number; pause(): void; play(): void; strike(): void; readonly paused: boolean; destroy(): void }

export function NightSea({ hour = 0.35, weather = 0.45, glow, wake, moonSide, paused, pausable, pauseLabel, fallback, onPauseChange, className, style, children }: NightSeaProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<NightSeaApi | null>(null);
  const now = useRef({ hour, weather, paused, onPauseChange });
  now.current = { hour, weather, paused, onPauseChange };

  useEffect(() => {
    const el = host.current!;
    const given = Object.fromEntries(Object.entries({ glow, wake, moonSide, pausable, pauseLabel, fallback }).filter(([, v]) => v !== undefined));
    const piece: NightSeaApi = mount(el, { hour: now.current.hour, weather: now.current.weather, ...given });
    api.current = piece;
    if (now.current.paused) piece.pause();
    const change = (e: Event) => now.current.onPauseChange?.((e as CustomEvent).detail.paused);
    el.addEventListener('pausechange', change);
    return () => { el.removeEventListener('pausechange', change); piece.destroy(); api.current = null; };
  }, [glow, wake, moonSide, pausable, pauseLabel, fallback]);

  useEffect(() => { if (api.current) api.current.hour = hour; }, [hour]);
  useEffect(() => { if (api.current) api.current.weather = weather; }, [weather]);
  useEffect(() => { if (paused !== undefined) paused ? api.current?.pause() : api.current?.play(); }, [paused]);

  return <div className={className} style={{ position: 'relative', ...style }}><div ref={host} style={{ position: 'absolute', inset: 0 }} />{children}</div>;
}
