'use client';
// Added by valyrian-design: Crystal cavern. The piece itself is in the served valyrian/crystal-cavern/ folder.
import { useEffect, useState, type ComponentProps } from 'react';
import { CrystalCavern as View, provide } from './CrystalCavernView';

const DEFAULT_BASE = '/valyrian';
type Props = ComponentProps<typeof View> & { /** Where the runtime files are served from. */ base?: string };

export function CrystalCavern({ base = DEFAULT_BASE, ...props }: Props) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    import(/* @vite-ignore */ /* webpackIgnore: true */ /* turbopackIgnore: true */ new URL(`${base}/crystal-cavern/crystal-cavern.js`, window.location.href).href)
      .then((m) => { provide(m.mount); if (live) setReady(true); })
      .catch((e) => console.error('crystal-cavern did not load. Check that the valyrian folder is served.', e));
    return () => { live = false; };
  }, [base]);
  const shown = props as unknown as ComponentProps<typeof View>;
  if (!ready) return <div className={shown.className} style={{ height: '100%', ...shown.style }} />;
  return <View {...shown} />;
}
export default CrystalCavern;
