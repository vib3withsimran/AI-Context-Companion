"use client";

import { ReactNode } from "react";
import { ArrowRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const BentoGrid = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => {
  return (
    <div
      className={cn(
        "grid w-full auto-rows-[22rem] grid-cols-1 md:grid-cols-3 gap-5",
        className
      )}
    >
      {children}
    </div>
  );
};

export interface BentoCardProps {
  name: string;
  className?: string;
  background?: ReactNode;
  Icon: React.ElementType;
  description: string;
  href?: string;
  cta?: string;
}

export const BentoCard = ({
  name,
  className,
  background,
  Icon,
  description,
  href = "#",
  cta = "Learn more",
}: BentoCardProps) => (
  <div
    key={name}
    className={cn(
      "group relative col-span-3 flex flex-col justify-between overflow-hidden rounded-2xl",
      "bg-white border border-stone-200/90 shadow-[0_2px_8px_rgba(0,0,0,0.04)]",
      "transition-all duration-300 hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] hover:border-stone-300",
      className
    )}
  >
    <div className="absolute inset-0 overflow-hidden pointer-events-none">{background}</div>
    <div className="pointer-events-none z-10 flex transform-gpu flex-col gap-1.5 p-6 transition-all duration-300 group-hover:-translate-y-8">
      <div className="size-10 rounded-xl bg-stone-100 flex items-center justify-center text-zinc-800 transition-all duration-300 ease-in-out group-hover:scale-95 group-hover:bg-zinc-900 group-hover:text-white mb-2">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-lg font-bold text-zinc-900 tracking-tight">
        {name}
      </h3>
      <p className="max-w-md text-xs leading-relaxed text-zinc-600">{description}</p>
    </div>

    <div
      className={cn(
        "pointer-events-none absolute bottom-0 flex w-full translate-y-10 transform-gpu flex-row items-center p-6 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 z-10"
      )}
    >
      <a
        href={href}
        className="pointer-events-auto inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900 hover:text-amber-600 transition-colors"
      >
        {cta}
        <ArrowRightIcon className="size-3.5" />
      </a>
    </div>
    <div className="pointer-events-none absolute inset-0 transform-gpu transition-all duration-300 group-hover:bg-stone-50/20" />
  </div>
);

export default BentoGrid;
