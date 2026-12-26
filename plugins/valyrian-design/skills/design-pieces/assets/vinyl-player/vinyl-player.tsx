'use client';
import { useEffect, useImperativeHandle, useRef, type CSSProperties, type Ref } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './vinyl-player.js';

export type VinylState = { playing: boolean; time: number; duration: number };
export type VinylHandle = { play(): void; pause(): void; toggle(): void; seek(seconds: number): void; readonly playing: boolean; readonly time: number; readonly duration: number };
export type VinylPlayerProps = {
  /** Address of an audio file. Leave out to run silent against `duration`. */
  src?: string;
  /** Seconds, used when there is no audio. */
  duration?: number;
  title?: string; artist?: string; side?: string;
  /** Where each track starts, in seconds. Drawn as the plain gaps between grooves. */
  tracks?: number[];
  labelColor?: string; labelInk?: string;
  /** A soft thump when the stylus lands. */
  sound?: boolean;
  names?: { play?: string; pause?: string; seek?: string };
  onPlay?: (s: VinylState) => void; onPause?: (s: VinylState) => void; onSeek?: (s: VinylState) => void; onTime?: (s: VinylState) => void; onEnded?: (s: VinylState) => void;
  handle?: Ref<VinylHandle>;
  className?: string; style?: CSSProperties;
};

/** Fills the box it is given; the default height is 520px. */
export function VinylPlayer({ src, onPlay, onPause, onSeek, onTime, onEnded, handle, className, style, ...options }: VinylPlayerProps) {
  const box = useRef<HTMLDivElement>(null), api = useRef<(VinylHandle & { destroy(): void }) | null>(null);
  const calls = useRef<Record<string, ((s: VinylState) => void) | undefined>>({}); calls.current = { play: onPlay, pause: onPause, seek: onSeek, time: onTime, ended: onEnded };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = box.current!, names = Object.keys(calls.current), hear = (e: Event) => calls.current[e.type.split(':')[1]]?.((e as CustomEvent<VinylState>).detail);
    names.forEach(n => el.addEventListener(`vinyl-player:${n}`, hear));
    api.current = mount(el, { ...JSON.parse(key), audio: src });
    return () => { names.forEach(n => el.removeEventListener(`vinyl-player:${n}`, hear)); api.current?.destroy(); api.current = null; };
  }, [key, src]);
  useImperativeHandle(handle, () => ({
    play: () => api.current?.play(), pause: () => api.current?.pause(), toggle: () => api.current?.toggle(), seek: (s: number) => api.current?.seek(s),
    get playing() { return !!api.current?.playing; }, get time() { return api.current?.time ?? 0; }, get duration() { return api.current?.duration ?? 0; },
  }), []);
  return <div ref={box} className={className} style={{ height: 520, ...style }} />;
}
