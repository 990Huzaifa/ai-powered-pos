import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "./utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-black/20 focus-visible:ring-offset-2 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default:
          "rounded-xl border border-black bg-[linear-gradient(180deg,#2c2c2c_0%,#1a1a1a_55%,#141414_100%)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_4px_10px_rgba(0,0,0,0.22)] hover:bg-[linear-gradient(180deg,#333_0%,#1f1f1f_55%,#171717_100%)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_5px_14px_rgba(0,0,0,0.28)] active:bg-[linear-gradient(180deg,#1a1a1a_0%,#111_100%)] active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.35),0_1px_2px_rgba(0,0,0,0.2)] active:translate-y-px",
        destructive:
          "rounded-xl border border-red-950 bg-[linear-gradient(180deg,#ef4444_0%,#dc2626_55%,#b91c1c_100%)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_10px_rgba(185,28,28,0.28)] hover:brightness-105 active:brightness-95 active:translate-y-px focus-visible:ring-destructive/30",
        outline:
          "rounded-xl border border-black/15 bg-white text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(0,0,0,0.06)] hover:bg-slate-50 hover:text-accent-foreground active:translate-y-px",
        secondary:
          "rounded-xl border border-black/10 bg-[linear-gradient(180deg,#f8fafc_0%,#e2e8f0_100%)] text-secondary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_6px_rgba(0,0,0,0.06)] hover:brightness-[0.98] active:translate-y-px",
        ghost:
          "rounded-xl hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 rounded-lg gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-11 rounded-xl px-6 has-[>svg]:px-4",
        icon: "size-9 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
