'use client';
// Added by valyrian-design: Fate die. The piece itself is in the served valyrian/fate-die/ folder.
import { useEffect, useState, type ComponentProps } from 'react';
import { FateDie as View, provide } from './FateDieView';

const DEFAULT_BASE = '/valyrian';
type Props = ComponentProps<typeof View> & { /** Where the runtime files are served from. */ base?: string };

export function FateDie({ base = DEFAULT_BASE, ...props }: Props) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    import(/* @vite-ignore */ /* webpackIgnore: true */ /* turbopackIgnore: true */ new URL(`${base}/fate-die/fate-die.js`, window.location.href).href)
      .then((m) => { provide(m.mount); if (live) setReady(true); })
      .catch((e) => console.error('fate-die did not load. Check that the valyrian folder is served.', e));
    return () => { live = false; };
  }, [base]);
  const shown = props as unknown as ComponentProps<typeof View>;
  if (!ready) return <div className={shown.className} style={{ height: 560, ...shown.style }} />;
  return <View {...shown} />;
}
export default FateDie;
