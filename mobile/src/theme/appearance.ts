export const appearanceModes = ['light', 'dark', 'system'] as const;
export type AppearanceMode = typeof appearanceModes[number];
export function readMode(value: string | null): AppearanceMode {
  return value === 'light' || value === 'dark' ? value : 'system';
}
export function resolveMode(mode: AppearanceMode, system: 'light' | 'dark' | null | undefined) {
  return mode === 'system' ? system ?? 'light' : mode;
}
export interface AppearanceStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}
const key = 'spendwise.appearance';
export function appearancePreference(storage: AppearanceStorage) {
  let pending = Promise.resolve();
  return {
    async load() { await pending; return readMode(await storage.getItem(key)); },
    save(mode: AppearanceMode) {
      const write = pending.then(() => storage.setItem(key, mode));
      pending = write.catch(() => {});
      return write;
    },
  };
}
