import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Buttons carry the tactile part of the design system:
 * - solid variants get an inner top highlight + hairline ring + soft drop,
 *   so they read as physical objects rather than flat rectangles
 * - every button presses in (scale 0.98) and eases back out
 * - focus is a soft tinted halo, never a hard offset outline
 */
const buttonVariants = cva(
  [
    "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium",
    "transition-[background-color,color,border-color,box-shadow,transform,filter] duration-150 ease-out-expo",
    "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
    "active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
    // The gap already spaces icons; older call sites also add a margin.
    "[&>svg.mr-1]:mr-0 [&>svg.mr-1.5]:mr-0 [&>svg.mr-2]:mr-0 [&>svg.mr-2.5]:mr-0 [&>svg.mr-3]:mr-0 [&>svg.ml-1]:ml-0 [&>svg.ml-1.5]:ml-0 [&>svg.ml-2]:ml-0",
  ].join(" "),
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-button hover:brightness-[1.07] hover:shadow-button-hover",
        destructive:
          "bg-destructive text-destructive-foreground shadow-button-destructive hover:brightness-[1.07]",
        outline:
          "border border-border bg-card text-foreground shadow-xs hover:border-foreground/15 hover:bg-accent hover:text-accent-foreground",
        secondary:
          "bg-foreground/[0.05] text-secondary-foreground hover:bg-foreground/[0.08]",
        ghost: "hover:bg-foreground/[0.05] hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline active:scale-100",
      },
      size: {
        default: "h-9 px-3.5",
        sm: "h-8 rounded-md px-3 text-[13px]",
        lg: "h-10 px-5",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
