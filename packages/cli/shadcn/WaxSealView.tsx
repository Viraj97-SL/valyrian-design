'use client';
// Added by valyrian-design: Wax Seal. The piece itself is in the served valyrian/wax-seal/ folder.
// The component from the library, with only its import of the runtime changed.
import { useEffect, useRef, type CSSProperties } from 'react';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mount: any;
/** Hands over the runtime once it has loaded. */
export const provide = (loaded: unknown) => { mount = loaded; };

export type WaxSealState = 'idle' | 'pressing' | 'sealed' | 'error';
export interface WaxSealApi { press(): void; fail(): void; reset(): void; setLabel(text: string): void; readonly state: WaxSealState; readonly button: HTMLButtonElement; destroy(): void }
export interface WaxSealProps {
  label?: string; busyLabel?: string; sealedLabel?: string; errorLabel?: string;
  /** Letters run round the rim of the crest; capitals and · only. */
  motto?: string;
  /** Wax colour as hex. */
  wax?: string;
  type?: 'submit' | 'button';
  resettable?: boolean;
  /** Return a promise to keep the stamp down while you save; a rejection cracks the wax. */
  onSubmit?: () => void | Promise<unknown>;
  onStateChange?: (state: WaxSealState) => void;
  /** Any CSS colour for the surface round the object. Lettering turns light or dark to suit it. */
  stage?: string;
  /** 'fade' dissolves the picture into the page, so there is no rectangle. */
  edge?: 'fade';
  className?: string; style?: CSSProperties;
}

/** Needs a parent with a size: it fills the box it is given. */
export function WaxSeal({ onSubmit, onStateChange, className, style, label, ...options }: WaxSealProps) {
  const host = useRef<HTMLDivElement>(null), api = useRef<WaxSealApi | null>(null);
  const calls = useRef({ onSubmit, onStateChange }); calls.current = { onSubmit, onStateChange };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = host.current!, seal: WaxSealApi = mount(el, { ...options, ...(label ? { label } : {}), onSubmit: () => calls.current.onSubmit?.() });
    api.current = seal;
    const tell = () => calls.current.onStateChange?.(seal.state), names = ['press', 'sealed', 'error', 'reset'];
    names.forEach((n) => el.addEventListener(`wax-seal:${n}`, tell));
    return () => { names.forEach((n) => el.removeEventListener(`wax-seal:${n}`, tell)); seal.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => { if (label) api.current?.setLabel(label); }, [label]);
  return <div ref={host} className={className} style={{ position: 'relative', width: '100%', height: '100%', ...style }} />;
}
