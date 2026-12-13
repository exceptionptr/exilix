import { createSignal } from "solid-js";
import { store } from "./Store";

export function createPersistedSignal<T>(key: string, initial: T, def: T) {
  const [value, setValue] = createSignal<T>(initial as Exclude<T, Function>);

  const hydrate = async () => {
    const saved = await store.get<T>(key);
    setValue(() => saved ?? def);
  };

  const set = async (next: T) => {
    setValue(() => next);
    await store.set(key, next);
    await store.save();
  };

  return [value, set, hydrate] as const;
}
