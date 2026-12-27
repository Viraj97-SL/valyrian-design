'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './code-tiles.js';

export type CodeTilesProps = {
  id?: string; name?: string; label?: string; help?: string; error?: string;
  required?: boolean; disabled?: boolean; readonly?: boolean;
  /** 4 to 8. */
  length?: number; letters?: boolean;
  /** Reject with words to say why the code was refused. */
  verify?: (code: string) => Promise<unknown>;
  onComplete?: (code: string) => void;
  className?: string; style?: CSSProperties;
};

/** For a form that must work before any script runs, put html(options) from the module in your server's page. */
export function CodeTiles({ verify, onComplete, className, style, ...options }: CodeTilesProps) {
  const host = useRef<HTMLDivElement>(null);
  const verifyRef = useRef(verify); verifyRef.current = verify;
  const onCompleteRef = useRef(onComplete); onCompleteRef.current = onComplete;
  const words = JSON.stringify(options);
  useEffect(() => {
    const node = host.current!, off = new AbortController();
    const piece = mount(node, { ...options, verify: verifyRef.current && ((code: string) => verifyRef.current!(code)), onComplete: onCompleteRef.current && ((code: string) => onCompleteRef.current!(code)) });
    return () => { off.abort(); piece.destroy(); };
  }, [words, !!verify, !!onComplete]);
  return <div key={words} ref={host} className={className} style={style} />;
}
