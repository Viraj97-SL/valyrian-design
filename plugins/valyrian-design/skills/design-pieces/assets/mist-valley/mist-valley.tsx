'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
// @ts-expect-error plain ES module without type declarations
import { mount } from './mist-valley.js';

export interface MistValleyProps {
  /** Time of day: 0 is moonlit night, 0.5 blue hour, 0.8 first light, 1 sunrise. Ignored while `scroll` is on. */
  hour?: number;
  /** Tie the hour to page scroll (`true`) or to a scrolling element. */
  scroll?: boolean | HTMLElement;
  /** How strongly the pointer moves the mist. */
  stir?: number;
  /** Mist density multiplier. */
  thickness?: number;
  /** Show the pause button. If you turn it off, offer your own control. */
  controls?: boolean;
  pauseLabel?: string;
  paused?: boolean;
  /** URL of the pine atlas (pines.webp). */
  pines?: string;
  fallback?: string;
  className?: string;
  style?: CSSProperties;
  /** Content laid over the background. */
  children?: ReactNode;
}

interface MistValleyApi { hour: number; pause(): void; play(): void; readonly paused: boolean; destroy(): void }

export function MistValley({ hour, scroll, stir, thickness, controls, pauseLabel, paused, pines, fallback, className, style, children }: MistValleyProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<MistValleyApi | null>(null);
  const startHour = useRef(hour);
  startHour.current = hour;

  useEffect(() => {
    const given = Object.fromEntries(Object.entries({ hour: startHour.current, scroll, stir, thickness, controls, pauseLabel, pines, fallback }).filter(([, v]) => v !== undefined));
    api.current = mount(host.current!, given);
    return () => { api.current?.destroy(); api.current = null; };
  }, [scroll, stir, thickness, controls, pauseLabel, pines, fallback]);

  useEffect(() => { if (api.current && hour !== undefined && !scroll) api.current.hour = hour; }, [hour, scroll]);
  useEffect(() => { if (api.current && paused !== undefined) paused ? api.current.pause() : api.current.play(); }, [paused, scroll, stir, thickness, controls, pauseLabel, pines, fallback]);

  return (
    <div className={className} style={{ position: 'relative', width: '100%', height: '100%', ...style }}>
      <div ref={host} style={{ position: 'absolute', inset: 0 }} />
      {children}
    </div>
  );
}
