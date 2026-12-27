'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
// @ts-ignore plain ES module, no types needed
import { mount } from './contact-sheet.js';

export type ContactSheetItem = { src: string; large?: string; alt?: string; caption?: string; width?: number; height?: number };
export type ContactSheetMark = 'ring' | 'cross';
export type ContactSheetProps = {
  /** Pictures in reading order. A bare address works too. */
  items: (ContactSheetItem | string)[];
  /** Printed at the head of the sheet and read out as the region's name. */
  title?: string;
  /** Marks to start with, by index. Read when the sheet is made. */
  marks?: Record<number, ContactSheetMark>;
  /** Any CSS colour in place of the wooden bench. */
  stage?: string;
  onMark?: (e: { index: number; mark: ContactSheetMark | null; ringed: number[]; crossed: number[] }) => void;
  onExport?: (e: { ringed: { index: number; caption: string; src: string }[]; crossed: { index: number; caption: string; src: string }[]; text: string }) => void;
  className?: string; style?: CSSProperties;
};

export function ContactSheet({ items, title, marks, stage, onMark, onExport, className, style }: ContactSheetProps) {
  const box = useRef<HTMLDivElement>(null);
  const calls = useRef({ onMark, onExport }); calls.current = { onMark, onExport };
  const rows = JSON.stringify(items);
  useEffect(() => {
    const api = mount(box.current!, {
      items: JSON.parse(rows), title, marks, stage,
      onMark: (e: Parameters<NonNullable<ContactSheetProps['onMark']>>[0]) => calls.current.onMark?.(e),
      onExport: (e: Parameters<NonNullable<ContactSheetProps['onExport']>>[0]) => calls.current.onExport?.(e),
    });
    return () => api.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- marks only set the start
  }, [rows, title, stage]);
  return <div ref={box} className={className} style={style} />;
}
