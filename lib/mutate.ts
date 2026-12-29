interface Item<T> {
  readonly key?: string;
  getValue(): Promise<T>;
  setValue(value: T): Promise<void>;
}

// Each item has an independent queue. A rejected write must not poison later writes.
const tails = new WeakMap<object, Promise<unknown>>();

export function mutate<T>(item: Item<T>, update: (current: T) => T | Promise<T>, read = () => item.getValue()): Promise<T> {
  const commit = async () => {
    const current = await read();
    const next = await update(current);
    if (next !== current) await item.setValue(next);
    return next;
  };
  // Extension pages share an origin. Host content scripts send writes to the worker.
  const run = (tails.get(item) ?? Promise.resolve()).then(async () =>
    item.key && globalThis.navigator?.locks
      ? await navigator.locks.request('ai-cc:' + item.key, commit)
      : await commit(),
  );
  tails.set(item, run.catch(() => undefined));
  return run;
}

export async function claim(item: Item<Record<string, number>>, key: string, now: number, gap = Infinity) {
  let acquired = false;
  await mutate(item, (values) => {
    if (values[key] && now - values[key] <= gap) return values;
    acquired = true;
    return { ...values, [key]: now };
  });
  return acquired;
}

type SyncState = { lastAttempt: number; owner?: string };

export async function acquireSync(item: Item<SyncState>, now: number, force: boolean) {
  const owner = crypto.randomUUID();
  const state = await mutate(item, (current) => {
    const age = now - current.lastAttempt;
    if (current.owner && age < 120_000) return current;
    if (!force && age < 20_000 && current.lastAttempt) return current;
    return { lastAttempt: now, owner };
  });
  return state.owner === owner ? owner : null;
}

export function releaseSync(item: Item<SyncState>, owner: string) {
  return mutate(item, (current) => current.owner === owner ? { lastAttempt: current.lastAttempt } : current);
}
