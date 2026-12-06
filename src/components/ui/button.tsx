import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-transparent text-sm leading-5 font-semibold whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-4 focus-visible:ring-primary/20 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-4 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default:
          "border-primary bg-primary text-primary-foreground shadow-xs hover:border-[color-mix(in_oklch,var(--primary),black_12%)] hover:bg-[color-mix(in_oklch,var(--primary),black_12%)]",
        outline:
          "border-input bg-background text-foreground/80 shadow-xs hover:bg-muted hover:text-foreground aria-expanded:bg-muted",
        secondary:
          "bg-secondary text-secondary-foreground shadow-xs hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_6%)] aria-expanded:bg-secondary",
        ghost:
          "text-foreground/80 hover:bg-muted hover:text-foreground aria-expanded:bg-muted",
        destructive:
          "border-destructive bg-destructive text-white shadow-xs hover:border-[color-mix(in_oklch,var(--destructive),black_12%)] hover:bg-[color-mix(in_oklch,var(--destructive),black_12%)] focus-visible:ring-destructive/20",
        link: "text-primary hover:text-[color-mix(in_oklch,var(--primary),black_15%)] hover:underline underline-offset-4",
      },
      size: {
        default: "h-10 px-4",
        xs: "h-8 gap-1.5 px-3 [&_svg:not([class*='size-'])]:size-4",
        sm: "h-9 px-3.5 [&_svg:not([class*='size-'])]:size-4",
        lg: "h-11 px-[18px] text-base leading-6",
        xl: "h-12 px-5 text-base leading-6",
        icon: "size-10",
        "icon-xs": "size-8 [&_svg:not([class*='size-'])]:size-4",
        "icon-sm": "size-9 [&_svg:not([class*='size-'])]:size-4",
        "icon-lg": "size-11",
      },
    },
    compoundVariants: [{ variant: "link", className: "h-auto px-0" }],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
