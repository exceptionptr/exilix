// Data: the search-strings entry is the shape the owner's store.json had
// after the search-strings feature (2026-12-13), with the text shortened.
import { expect, test } from "bun:test";
import { migrateStore, type MigratableStore } from "@/lib/StoreMigrations";

const fakeStore = (data: Record<string, unknown>) => {
  const map = new Map(Object.entries(data));
  const store: MigratableStore = {
    get: async <T>(k: string) => map.get(k) as T | undefined,
    set: async (k, v) => void map.set(k, v),
    delete: async (k) => map.delete(k),
  };
  return { store, map };
};

const LIST = [{ name: "Act1", text: '!Mace|Staff|Spear "s: (am|ri|be|bow)"' }];

test("the search-strings list moves off the hotkey's key", async () => {
  const { store, map } = fakeStore({ searchStrings: LIST });
  expect((await migrateStore(store)).length).toBe(1);
  expect(map.get("searchStringList")).toEqual(LIST);
  expect(map.has("searchStrings")).toBe(false);
});

test("a saved hotkey and an existing new list are left alone", async () => {
  const { store, map } = fakeStore({
    searchStrings: "Control+Shift+S",
    searchStringList: LIST,
  });
  expect(await migrateStore(store)).toEqual([]);
  expect(map.get("searchStrings")).toBe("Control+Shift+S");
  expect(map.get("searchStringList")).toEqual(LIST);
});
