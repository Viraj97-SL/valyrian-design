'use client';
// Added by valyrian-design: Potion. The piece itself is in the served valyrian/potion/ folder.
import { useEffect, useState, type ComponentProps } from 'react';
import { Potion as View, provide } from './PotionView';

const DEFAULT_BASE = '/valyrian';
type Props = ComponentProps<typeof View> & { /** Where the runtime files are served from. */ base?: string };

export function Potion({ base = DEFAULT_BASE, ...props }: Props) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    import(/* @vite-ignore */ /* webpackIgnore: true */ /* turbopackIgnore: true */ new URL(`${base}/potion/potion.js`, window.location.href).href)
      .then((m) => { provide(m.mount); if (live) setReady(true); })
      .catch((e) => console.error('potion did not load. Check that the valyrian folder is served.', e));
    return () => { live = false; };
  }, [base]);
  const shown = props as unknown as ComponentProps<typeof View>;
  if (!ready) return <div className={shown.className} style={{ height: '100%', ...shown.style }} />;
  return <View {...shown} />;
}
export default Potion;
