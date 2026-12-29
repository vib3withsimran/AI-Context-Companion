import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useItem } from '@/entrypoints/popup/ui';

it('ignores an old recovery snapshot after a newer save succeeds', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  const root = createRoot(host);
  let stored = 0;
  let release!: (value: number) => void;
  const recovery = new Promise<number>((resolve) => { release = resolve; });
  const item = {
    getValue: vi.fn(async () => stored),
    setValue: async (value: number) => {
      if (value === 1) throw new Error('write failed');
      stored = value;
    },
    watch: () => () => {},
  };
  let save!: (value: number) => Promise<void>;
  function Probe() {
    const [value, setValue] = useItem(item, 0);
    save = setValue;
    return <span>{value}</span>;
  }
  try {
    await act(async () => { root.render(<Probe />); });
    item.getValue.mockResolvedValueOnce(0).mockReturnValueOnce(recovery);
    let failed!: Promise<unknown>;
    await act(async () => {
      failed = save(1).catch((error) => error);
      await vi.waitFor(() => expect(item.getValue).toHaveBeenCalledTimes(3));
      await save(2);
    });
    await act(async () => {
      release(0);
      expect(await failed).toBeInstanceOf(Error);
    });
    expect(stored).toBe(2);
    expect(host.textContent).toBe('2');
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
