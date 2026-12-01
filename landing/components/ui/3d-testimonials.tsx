"use client";

import React, { ComponentPropsWithoutRef, useRef } from 'react';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent } from '@/components/ui/card';

export interface MarqueeProps extends ComponentPropsWithoutRef<'div'> {
  className?: string;
  reverse?: boolean;
  pauseOnHover?: boolean;
  children: React.ReactNode;
  vertical?: boolean;
  repeat?: number;
  autoFill?: boolean;
  ariaLabel?: string;
  ariaLive?: 'off' | 'polite' | 'assertive';
  ariaRole?: string;
}

export function Marquee({
  className,
  reverse = false,
  pauseOnHover = false,
  children,
  vertical = false,
  repeat = 4,
  ariaLabel,
  ariaLive = 'off',
  ariaRole = 'marquee',
  ...props
}: MarqueeProps) {
  const marqueeRef = useRef<HTMLDivElement>(null);

  return (
    <div
      {...props}
      ref={marqueeRef}
      data-slot="marquee"
      className={cn(
        'group flex overflow-hidden p-2 [--duration:40s] [--gap:1rem] [gap:var(--gap)]',
        {
          'flex-row': !vertical,
          'flex-col': vertical,
        },
        className,
      )}
      aria-label={ariaLabel}
      aria-live={ariaLive}
      role={ariaRole}
      tabIndex={0}
    >
      {React.useMemo(
        () => (
          <>
            {Array.from({ length: repeat }, (_, i) => (
              <div
                key={i}
                className={cn(
                  !vertical ? 'flex-row [gap:var(--gap)]' : 'flex-col [gap:var(--gap)]',
                  'flex shrink-0 justify-around',
                  !vertical && 'animate-marquee flex-row',
                  vertical && 'animate-marquee-vertical flex-col',
                  pauseOnHover && 'group-hover:[animation-play-state:paused]',
                  reverse && '[animation-direction:reverse]',
                )}
              >
                {children}
              </div>
            ))}
          </>
        ),
        [repeat, children, vertical, pauseOnHover, reverse],
      )}
    </div>
  );
}

export const testimonials = [
  {
    name: 'Aarav Sharma',
    username: '@aarav_dev',
    body: 'Swapping from Claude 3.7 to GPT-4o mid-debugging without losing my stack trace saved my entire afternoon.',
    img: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=face',
    country: '🇮🇳 India',
  },
  {
    name: 'Elena Rostova',
    username: '@elena_arch',
    body: 'The multi-tier anchored usage radar is the only tool that accurately catches my Claude quota before I hit lock out.',
    img: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=100&h=100&fit=crop&crop=face',
    country: '🇩🇪 Germany',
  },
  {
    name: 'Marcus Vance',
    username: '@marcus_v',
    body: 'Secret sanitizer automatically stripped my OpenAI key and company bearer tokens before sending. Pure peace of mind.',
    img: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop&crop=face',
    country: '🇺🇸 USA',
  },
  {
    name: 'Kavita Iyer',
    username: '@kavita_ai',
    body: 'I do 20+ model handoffs a day between Claude and Gemini 2.0 Flash. The 280-token capsule is sheer genius.',
    img: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=100&h=100&fit=crop&crop=face',
    country: '🇮🇳 India',
  },
  {
    name: 'Liam O’Connor',
    username: '@liam_oc',
    body: 'Clean structured markdown capsules with only decisions and code diffs. No 9,000 token hallucination bloat.',
    img: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop&crop=face',
    country: '🇬🇧 UK',
  },
  {
    name: 'Kenji Sato',
    username: '@kenji_s',
    body: 'Best developer extension on my shelf. Zero telemetry, 100% local client-side execution. Highly recommended.',
    img: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=100&h=100&fit=crop&crop=face',
    country: '🇯🇵 Japan',
  },
  {
    name: 'Sophie Martin',
    username: '@sophie_ml',
    body: 'The in-chat floating quick-handoff pill makes jumping models as fast as pressing Cmd+K. Simply indispensable.',
    img: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&h=100&fit=crop&crop=face',
    country: '🇫🇷 France',
  },
  {
    name: 'Rohan Mehta',
    username: '@rohan_builds',
    body: 'At ₹79/mo for Pro Sync, this pays for itself in the first hour of deep coding every single week.',
    img: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=100&h=100&fit=crop&crop=face',
    country: '🇮🇳 India',
  },
];

export function TestimonialCard({ img, name, username, body, country }: (typeof testimonials)[number]) {
  return (
    <Card className="w-64 bg-white/90 backdrop-blur-sm border-stone-200 shadow-sm hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-center gap-2.5">
          <Avatar className="size-9 border border-stone-100">
            <AvatarImage src={img} alt={name} />
            <AvatarFallback>{name[0]}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <figcaption className="text-xs font-semibold text-zinc-900 flex items-center gap-1">
              {name} <span className="text-[10px] opacity-80">{country}</span>
            </figcaption>
            <p className="text-[11px] font-medium text-zinc-500">{username}</p>
          </div>
        </div>
        <blockquote className="mt-2.5 text-xs text-zinc-700 leading-relaxed font-normal">{body}</blockquote>
      </CardContent>
    </Card>
  );
}

export function Testimonials3D() {
  return (
    <>
      {/* Mobile Layout (< 768px): 2 clean horizontal marquee rows with narrow edge fades */}
      <div className="md:hidden border border-stone-200/80 rounded-2xl relative flex flex-col gap-3 py-5 w-full overflow-hidden bg-stone-50/50">
        <Marquee pauseOnHover repeat={3} className="[--duration:32s] [--gap:0.75rem]">
          {testimonials.slice(0, 4).map((review) => (
            <TestimonialCard key={review.username + '-mob1'} {...review} />
          ))}
        </Marquee>
        <Marquee pauseOnHover reverse repeat={3} className="[--duration:34s] [--gap:0.75rem]">
          {testimonials.slice(4, 8).map((review) => (
            <TestimonialCard key={review.username + '-mob2'} {...review} />
          ))}
        </Marquee>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#FAFAF8] to-transparent z-10" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#FAFAF8] to-transparent z-10" />
      </div>

      {/* Desktop/Laptop Layout (md+): 3D Perspective 4-column Marquee */}
      <div className="hidden md:flex border border-stone-200/80 rounded-2xl relative h-[480px] w-full max-w-5xl mx-auto flex-row items-center justify-center overflow-hidden bg-stone-50/50 [perspective:300px]">
        <div
          className="flex flex-row items-center gap-4"
          style={{
            transform:
              'translateX(-60px) translateY(0px) translateZ(-80px) rotateX(18deg) rotateY(-8deg) rotateZ(16deg)',
          }}
        >
          {/* Column 1 (down) */}
          <Marquee vertical pauseOnHover repeat={3} className="[--duration:36s]">
            {testimonials.slice(0, 4).map((review) => (
              <TestimonialCard key={review.username} {...review} />
            ))}
          </Marquee>
          {/* Column 2 (up) */}
          <Marquee vertical pauseOnHover reverse repeat={3} className="[--duration:34s]">
            {testimonials.slice(4, 8).map((review) => (
              <TestimonialCard key={review.username + '-rev'} {...review} />
            ))}
          </Marquee>
          {/* Column 3 (down) */}
          <Marquee vertical pauseOnHover repeat={3} className="[--duration:40s]">
            {testimonials.slice(2, 6).map((review) => (
              <TestimonialCard key={review.username + '-col3'} {...review} />
            ))}
          </Marquee>
          {/* Column 4 (up) */}
          <Marquee vertical pauseOnHover reverse repeat={3} className="[--duration:38s]">
            {testimonials.slice(0, 4).map((review) => (
              <TestimonialCard key={review.username + '-col4'} {...review} />
            ))}
          </Marquee>
        </div>

        {/* Gradient overlays */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#FAFAF8] to-transparent"></div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#FAFAF8] to-transparent"></div>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-[#FAFAF8] to-transparent"></div>
        <div className="pointer-events-none absolute inset-y-0 right-0 w-28 bg-gradient-to-l from-[#FAFAF8] to-transparent"></div>
      </div>
    </>
  );
}
export default Testimonials3D;
