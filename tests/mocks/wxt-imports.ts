const store = new Map<string, unknown>();
const watchers = new Map<string, Set<(value: unknown) => void>>();
const listeners: Array<(...args: any[]) => unknown> = [];

const event = { addListener: (_listener: (...args: any[]) => unknown) => undefined };

export const browser = {
  tabs: { create: async () => undefined },
  runtime: {
    id: 'test-extension',
    sendMessage: async () => undefined,
    onMessage: { addListener: (listener: (...args: any[]) => unknown) => listeners.push(listener) },
    onStartup: event,
    onInstalled: event,
    setUninstallURL: async () => undefined,
    getURL: (path: string) => path,
    getManifest: () => ({ version: 'test' }),
  },
  commands: { onCommand: event },
  alarms: { create: () => undefined, onAlarm: event },
};

export const defineBackground = (setup: () => void) => setup();
export const backgroundMessageListeners = listeners;

export const storage = {
  defineItem: <T>(key: string, opts: { fallback: T }) => ({
    getValue: async () => (store.has(key) ? (store.get(key) as T) : opts.fallback),
    setValue: async (value: T) => {
      store.set(key, value);
      watchers.get(key)?.forEach((cb) => cb(value));
    },
    watch: (cb: (value: T) => void) => {
      const set = watchers.get(key) ?? new Set<(value: unknown) => void>();
      const wrapped = cb as (value: unknown) => void;
      set.add(wrapped);
      watchers.set(key, set);
      return () => {
        set.delete(wrapped);
      };
    },
  }),
};
