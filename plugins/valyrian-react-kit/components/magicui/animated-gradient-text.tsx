/*
 * Source: https://github.com/magicuidesign/magicui/blob/6a1257243bc6eb2e571df203307da8a5a3ce8722/apps/www/registry/magicui/animated-gradient-text.tsx
 * Licence: MIT, Copyright (c) Magic UI. Full text: licenses/magicui-LICENSE.txt
 * Original path: apps/www/registry/magicui/animated-gradient-text.tsx
 */
import { type ComponentPropsWithoutRef } from "react"

import { cn } from "@/lib/utils"

export interface AnimatedGradientTextProps extends ComponentPropsWithoutRef<"div"> {
  /** The speed of the gradient animation. */
  speed?: number
  /** The starting color of the gradient. */
  colorFrom?: string
  /** The ending color of the gradient. */
  colorTo?: string
}

export function AnimatedGradientText({
  children,
  className,
  speed = 1,
  colorFrom = "#ffaa40",
  colorTo = "#9c40ff",
  ...props
}: AnimatedGradientTextProps) {
  return (
    <span
      style={
        {
          "--bg-size": `${speed * 300}%`,
          "--color-from": colorFrom,
          "--color-to": colorTo,
        } as React.CSSProperties
      }
      className={cn(
        `animate-gradient inline bg-linear-to-r from-(--color-from) via-(--color-to) to-(--color-from) bg-size-[var(--bg-size)_100%] bg-clip-text text-transparent motion-reduce:animate-none`,
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}
