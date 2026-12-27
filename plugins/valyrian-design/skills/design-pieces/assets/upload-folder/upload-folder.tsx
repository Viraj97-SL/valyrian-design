'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './upload-folder.js';

export type UploadedFile = { name: string; size: number; state: string; value?: string };
export type UploadFolderProps = {
  id?: string; name?: string; label?: string; help?: string; error?: string;
  required?: boolean; disabled?: boolean; readonly?: boolean;
  accept?: string; maxBytes?: number; maxFiles?: number; parallel?: number; existing?: string[];
  /** Send one file; resolve with what the form should carry. Check type and size again on the server. */
  upload?: (file: File, job: { progress(sent: number): void; signal: AbortSignal }) => Promise<string>;
  onChange?: (files: UploadedFile[]) => void;
  className?: string; style?: CSSProperties;
};

/** For a form that must work before any script runs, put html(options) from the module in your server's page. */
export function UploadFolder({ onChange, upload, className, style, ...options }: UploadFolderProps) {
  const host = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange); onChangeRef.current = onChange;
  const uploadRef = useRef(upload); uploadRef.current = upload;
  const words = JSON.stringify(options);
  useEffect(() => {
    const node = host.current!, off = new AbortController();
    node.addEventListener('upload-folder:change', (e) => onChangeRef.current?.((e as CustomEvent).detail.files), { signal: off.signal });
    const piece = mount(node, { ...options, upload: uploadRef.current && ((file: File, job: any) => uploadRef.current!(file, job)) });
    return () => { off.abort(); piece.destroy(); };
  }, [words, !!upload]);
  return <div key={words} ref={host} className={className} style={style} />;
}
