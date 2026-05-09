import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

type CardTone = "warm" | "sage" | "sky";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  tone?: CardTone;
}

const toneClasses: Record<CardTone, string> = {
  warm: "border-peach-deep/35 bg-mist/82",
  sage: "border-sage/45 bg-botanical/82",
  sky: "border-sky-soft/45 bg-mist/82",
};

export function Card({
  children,
  className,
  tone = "warm",
  ...props
}: CardProps) {
  return (
    <div
      className={cx(
        "rounded-[8px] border p-6 shadow-soft",
        toneClasses[tone],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
