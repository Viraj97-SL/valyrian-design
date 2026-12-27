'use client';
import { useEffect, useRef } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './treemap-sunburst.js';

type Props = { data?: unknown; theme?: string; mode?: 'light' | 'dark' | 'auto'; frame?: boolean; className?: string };

/** Tree map that turns into rings. Leave data undefined while it loads; pass null when there is none. */
export default function TreemapSunburst({ data, theme, mode = 'auto', frame = false, className }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<ReturnType<typeof mount> | null>(null);

  useEffect(() => {
    chart.current = mount(host.current!, { theme, mode, frame });
    return () => { chart.current?.destroy(); chart.current = null; };
  }, [theme, mode, frame]);

  useEffect(() => { chart.current?.update(data); }, [data, theme, mode, frame]);

  return <div ref={host} className={className} />;
}
