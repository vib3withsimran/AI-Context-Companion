import { mutate } from '@/lib/mutate';
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';

export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`glass rounded-2xl p-3 ${className}`}>{children}</div>
);

export function Btn({ variant = 'ghost', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' }) {
  const base = 'rounded-xl px-3 py-2 text-[13px] font-medium transition disabled:opacity-40 disabled:cursor-not-allowed';
  const look =
    variant === 'primary'
      ? 'bg-white/90 text-slate-900 hover:bg-white'
      : 'bg-white/8 border border-white/12 text-white/85 hover:bg-white/15';
  return <button {...p} className={`${base} ${look} ${className}`} />;
}

export const Muted = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <p className={`text-[12px] text-white/50 ${className}`}>{children}</p>
);

export function Bar({ ratio, danger }: { ratio: number; danger: boolean }) {
  return (
    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
      <div
        className={`h-full rounded-full transition-all ${danger ? 'bg-rose-400' : 'bg-indigo-300'}`}
        style={{ width: `${Math.min(100, Math.round(ratio * 100))}%` }}
      />
    </div>
  );
}

interface Item<T> { getValue(): Promise<T>; setValue(v: T): Promise<void>; watch(cb: (v: T) => void): () => void }

export function useItem<T>(item: Item<T>, initial: T): [T, (v: T | ((current: T) => T)) => Promise<void>] {
  const [val, setVal] = useState<T>(initial);
  const generation = useRef(0);
  const pending = useRef(false);
  useEffect(() => {
    let active = true;
    const refresh = (value: T) => {
      if (active && !pending.current) setVal(value);
    };
    const initialGeneration = generation.current;
    item.getValue().then((value) => {
      if (initialGeneration === generation.current) refresh(value);
    });
    const stop = item.watch(refresh);
    return () => { active = false; stop(); };
  }, [item]);
  return [val, async (v) => {
    const update = typeof v === 'function' ? v as (current: T) => T : () => v as T;
    const mine = ++generation.current;
    pending.current = true;
    setVal(update);
    try {
      const saved = await mutate(item, update);
      if (generation.current === mine) setVal(saved);
    } catch (error) {
      const saved = await item.getValue();
      if (generation.current === mine) setVal(saved);
      throw error;
    } finally {
      if (generation.current === mine) pending.current = false;
    }
  }];
}

export function useFlash(): [string, (m: string) => void] {
  const [msg, setMsg] = useState('');
  return [msg, (m) => { setMsg(m); setTimeout(() => setMsg(''), 2500); }];
}
