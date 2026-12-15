import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Loader2 } from "lucide-react"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "group/button inline-flex min-w-[80px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap transition-all outline-none select-none focus-visible:ring-3 focus-visible:ring-red-700/50 active:opacity-80 disabled:pointer-events-none disabled:bg-muted disabled:border-border disabled:text-muted-foreground disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:opacity-90",
        outline:
          "border border-foreground bg-transparent text-foreground hover:opacity-90",
        secondary:
          "border border-border bg-secondary text-foreground hover:opacity-90",
        ghost:
          "bg-transparent text-foreground hover:opacity-90",
        destructive:
          "bg-destructive text-destructive-foreground hover:opacity-90",
        link:
          "bg-transparent text-link underline-offset-4 hover:underline hover:opacity-90",
      },
      size: {
        default:
          "gap-[var(--spacing-2)] rounded-[var(--radius-4)] px-[var(--spacing-6)] py-[var(--spacing-2)] text-label-lg active:rounded-[var(--radius-3)] [&_svg:not([class*='size-'])]:size-6",
        sm:
          "gap-[var(--spacing-2)] rounded-[var(--radius-3)] px-[var(--spacing-4)] py-[var(--spacing-2)] text-label-md active:rounded-[var(--radius-2)] [&_svg:not([class*='size-'])]:size-5",
        md:
          "gap-[var(--spacing-2)] rounded-[var(--radius-4)] px-[var(--spacing-6)] py-[var(--spacing-2)] text-label-lg active:rounded-[var(--radius-3)] [&_svg:not([class*='size-'])]:size-6",
        lg:
          "gap-[var(--spacing-3)] rounded-[var(--radius-full)] px-[var(--spacing-12)] py-[var(--spacing-1-5)] text-label-xl active:rounded-[var(--radius-4)] [&_svg:not([class*='size-'])]:size-8",
        icon: "size-9 min-w-0 rounded-[var(--radius-3)] [&_svg:not([class*='size-'])]:size-5",
        "icon-sm":
          "size-8 min-w-0 rounded-[var(--radius-2)] [&_svg:not([class*='size-'])]:size-4",
        "icon-lg":
          "size-10 min-w-0 rounded-[var(--radius-4)] [&_svg:not([class*='size-'])]:size-6",
      },
    },
    compoundVariants: [
      {
        variant: "outline",
        size: "lg",
        className: "border-2",
      },
    ],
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
  loading = false,
  disabled,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    loading?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  if (asChild) {
    return (
      <Comp
        data-slot="button"
        data-variant={variant}
        data-size={size}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      >
        {children}
      </Comp>
    )
  }

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        buttonVariants({ variant, size, className }),
        loading && "disabled:opacity-70"
      )}
      {...props}
    >
      {loading && <Loader2 className="size-6 animate-spin" aria-hidden="true" />}
      {children}
    </Comp>
  )
}

export { Button, buttonVariants }
