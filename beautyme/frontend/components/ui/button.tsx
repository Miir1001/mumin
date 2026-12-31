import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

type Variant = "primary" | "accent" | "secondary" | "ghost";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-white hover:bg-[#3a3734]",
  // Ink on accent: white on #C28A72 is only 2.9:1.
  accent: "bg-accent text-ink hover:bg-[#cf9c86]",
  secondary: "border border-control bg-canvas text-ink hover:border-ink",
  ghost: "text-ink hover:bg-surface",
};
const sizes: Record<Size, string> = {
  sm: "min-h-10 px-4 text-sm",
  md: "min-h-11 px-5 text-[0.9375rem]",
  lg: "min-h-13 px-7 text-base",
};

/** Shared by <Button> and by links that need to look like one. */
export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-control font-medium whitespace-nowrap transition-colors disabled:opacity-50 aria-disabled:opacity-50",
    variants[variant], sizes[size], className,
  );
}

export function Button({
  variant, size, className, type = "button", ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}
