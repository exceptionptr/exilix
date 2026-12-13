/** The part of the store the migrations use (plugin-store's `Store`). */
export interface MigratableStore {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<boolean>;
}

/**
 * Fixes saved data from earlier builds, once, before anything reads it.
 * Returns what was changed, for the log.
 *
 * - The search-strings list was saved under `searchStrings`, the key its
 *   hotkey uses too, so the hotkey tried to register the list. The list
 *   moves to `searchStringList`; the hotkey falls back to its default.
 */
export const migrateStore = async (store: MigratableStore) => {
  const done: string[] = [];
  const old = await store.get<unknown>("searchStrings");
  if (Array.isArray(old)) {
    if ((await store.get("searchStringList")) === undefined) {
      await store.set("searchStringList", old);
    }
    await store.delete("searchStrings");
    done.push("search-strings list moved to searchStringList");
  }
  return done;
};
