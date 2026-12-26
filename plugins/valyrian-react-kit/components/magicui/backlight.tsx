/*
 * Source: https://github.com/magicuidesign/magicui/blob/6a1257243bc6eb2e571df203307da8a5a3ce8722/apps/www/registry/magicui/backlight.tsx
 * Licence: MIT, Copyright (c) Magic UI. Full text: licenses/magicui-LICENSE.txt
 * Original path: apps/www/registry/magicui/backlight.tsx
 */
import { useId, type ReactElement } from "react"

type BacklightProps = {
  /** The video, image, or SVG element to apply the backlight effect to. */
  children?: ReactElement
  /** Additional class names for the wrapper div. */
  className?: string
  /** The blur intensity of the backlight glow effect. */
  blur?: number
}

export function Backlight({ blur = 20, children, className }: BacklightProps) {
  const id = useId()

  return (
    <div className={className}>
      <svg width="0" height="0" aria-hidden="true">
        <filter id={id} y="-50%" x="-50%" width="200%" height="200%">
          <feGaussianBlur
            in="SourceGraphic"
            stdDeviation={blur}
            result="blurred"
          ></feGaussianBlur>
          <feColorMatrix
            type="saturate"
            in="blurred"
            values="4"
          ></feColorMatrix>
          <feComposite in="SourceGraphic" operator="over"></feComposite>
        </filter>
      </svg>

      <div style={{ filter: `url(#${id})` }}>{children}</div>
    </div>
  )
}
