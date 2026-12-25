import type { ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Button styles. Used by <Button> and by links that look like buttons, so a
 * navigation action keeps the same appearance as a form action.
 */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium whitespace-nowrap transition-[color,background-color,scale] duration-150 active:scale-[0.98] cursor-pointer select-none disabled:pointer-events-none disabled:opacity-50 min-h-11 px-5 py-2 md:min-h-9",
  {
    variants: {
      variant: {
        primary:
          "bg-gold text-gold-foreground hover:bg-gold-hover",
        secondary:
          "bg-surface-raised text-foreground border border-border-control hover:bg-surface-muted",
        ghost: "text-foreground hover:bg-surface-muted",
      },
    },
    defaultVariants: {
      variant: "primary",
    },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & ButtonVariantProps;

export function Button({ className, variant, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant }), className)}
      {...props}
    />
  );
}
