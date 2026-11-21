import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';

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

export function useItem<T>(item: Item<T>, initial: T): [T, (v: T) => Promise<void>] {
  const [val, setVal] = useState<T>(initial);
  useEffect(() => {
    item.getValue().then(setVal);
    return item.watch((v) => setVal(v));
  }, []);
  return [val, async (v: T) => { setVal(v); await item.setValue(v); }];
}

export function useFlash(): [string, (m: string) => void] {
  const [msg, setMsg] = useState('');
  return [msg, (m) => { setMsg(m); setTimeout(() => setMsg(''), 2500); }];
}
