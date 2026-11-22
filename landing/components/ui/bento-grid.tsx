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
        "grid w-full grid-cols-1 md:grid-cols-3 gap-6 auto-rows-fr",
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
      "group relative col-span-3 flex flex-col justify-between rounded-2xl overflow-hidden",
      "bg-white border border-stone-200/90 shadow-[0_2px_8px_rgba(0,0,0,0.04)]",
      "transition-all duration-300 hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] hover:border-stone-300",
      className
    )}
  >
    {/* 1. Header Zone: Icon, Title, Description */}
    <div className="p-6 pb-2 flex flex-col gap-2">
      <div className="size-10 rounded-xl bg-stone-100 flex items-center justify-center text-zinc-800 transition-all duration-300 ease-in-out group-hover:scale-95 group-hover:bg-zinc-900 group-hover:text-white mb-1">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-lg font-bold text-zinc-900 tracking-tight">
        {name}
      </h3>
      <p className="text-xs leading-relaxed text-zinc-600">{description}</p>
    </div>

    {/* 2. Visual Demo / Interactive Mockup Zone - Dedicated space, NO overlapping! */}
    <div className="flex-1 flex items-center justify-center px-6 py-4 min-h-[140px]">
      {background}
    </div>

    {/* 3. Action Link Bar */}
    <div className="px-6 py-3 border-t border-stone-100 flex items-center justify-between bg-stone-50/50 rounded-b-2xl mt-auto">
      <a
        href={href}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 hover:text-amber-600 transition-colors"
      >
        {cta}
        <ArrowRightIcon className="size-3.5" />
      </a>
    </div>
  </div>
);

export default BentoGrid;
