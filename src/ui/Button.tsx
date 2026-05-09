"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cx } from "./cx";

type ButtonVariant = "primary" | "secondary" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  iconPosition?: "left" | "right";
  isLoading?: boolean;
}

const baseClasses =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full border font-semibold transition duration-200 ease-out focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-peach-deep disabled:pointer-events-none disabled:opacity-55";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border-peach-deep bg-peach-deep text-ink shadow-button hover:-translate-y-px hover:bg-pink-soft active:translate-y-0 active:shadow-none",
  secondary:
    "border-sage-deep/35 bg-mist text-ink shadow-[0_4px_10px_rgb(97_75_45_/_0.06)] hover:-translate-y-px hover:bg-cream active:translate-y-0",
  ghost:
    "border-transparent bg-transparent text-ink/75 hover:bg-mist/65 hover:text-ink active:bg-mist/85",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-9 px-4 text-sm",
  md: "min-h-11 px-5 text-base",
  lg: "min-h-14 px-8 text-lg",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      className,
      disabled,
      icon,
      iconPosition = "left",
      isLoading = false,
      size = "md",
      type = "button",
      variant = "primary",
      ...props
    },
    ref
  ) => {
    const showLeftIcon = icon && iconPosition === "left" && !isLoading;
    const showRightIcon = icon && iconPosition === "right" && !isLoading;

    return (
      <button
        ref={ref}
        className={cx(
          baseClasses,
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        disabled={disabled || isLoading}
        type={type}
        {...props}
      >
        {isLoading ? (
          <span
            aria-hidden="true"
            className="h-4 w-4 rounded-full border-2 border-current/25 border-t-current motion-safe:animate-spin"
          />
        ) : null}
        {showLeftIcon ? <span className="flex h-5 w-5 items-center">{icon}</span> : null}
        <span>{children}</span>
        {showRightIcon ? <span className="flex h-5 w-5 items-center">{icon}</span> : null}
      </button>
    );
  }
);

Button.displayName = "Button";
