import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

const iconButtonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center transition-all outline-none select-none focus-visible:ring-3 focus-visible:ring-red-700/50 active:opacity-80 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:opacity-90",
        outline:
          "border border-border bg-transparent text-foreground hover:bg-secondary",
        secondary:
          "border border-border bg-secondary text-foreground hover:opacity-90",
        ghost: "bg-transparent text-foreground hover:bg-secondary",
        destructive:
          "bg-destructive text-destructive-foreground hover:opacity-90",
      },
      size: {
        default: "size-9 rounded-[var(--radius-3)] [&_svg:not([class*='size-'])]:size-5",
        sm: "size-8 rounded-[var(--radius-2)] [&_svg:not([class*='size-'])]:size-4",
        md: "size-9 rounded-[var(--radius-3)] [&_svg:not([class*='size-'])]:size-5",
        lg: "size-10 rounded-[var(--radius-4)] [&_svg:not([class*='size-'])]:size-6",
      },
    },
    defaultVariants: {
      variant: "ghost",
      size: "default",
    },
  },
);

export type IconButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof iconButtonVariants> & {
    asChild?: boolean;
    "aria-label": string;
  };

function IconButton({
  className,
  variant = "ghost",
  size = "default",
  asChild = false,
  type = "button",
  ...props
}: IconButtonProps) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="icon-button"
      data-variant={variant}
      data-size={size}
      type={asChild ? undefined : type}
      className={cn(iconButtonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { IconButton, iconButtonVariants };
