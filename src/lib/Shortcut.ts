import { register, unregister } from "@tauri-apps/plugin-global-shortcut";
import { createStore, onSettled } from "solid-js";
import { showOverlay } from "./ShowOverlay";
import { error } from "@tauri-apps/plugin-log";
import { store } from "./Store";

export const [shortcuts, setShortcuts] = createStore<Record<string, string>>(
  {},
);
export const [errors, setErrors] = createStore<Record<string, boolean>>({});
const handlers = new Map<
  string,
  { action: () => void; global: boolean; press?: () => void }
>();
const users = new Map<string, number>();

const registerShortcut = async (
  name: string,
  shortcut: string,
  global: boolean,
  action: () => void,
  fallback = true,
  reclaim = true,
  press?: () => void,
): Promise<void> => {
  try {
    await register(shortcut, (e) => {
      if (!(global || showOverlay())) return;
      if (e.state === "Pressed") press?.();
      else action?.();
    });

    setShortcuts((s) => {
      s[name] = shortcut;
    });
    handlers.set(name, { action, global, press });

    await store.set(name, shortcut);
    await store.save();

    setErrors((s) => {
      s[name] = false;
    });
  } catch (e) {
    // After a page reload the app process still holds this page's earlier
    // registration, bound to the discarded page. Drop it and register again.
    if (reclaim && String(e).includes("already registered")) {
      await unregisterShortcut(shortcut);
      return registerShortcut(
        name,
        shortcut,
        global,
        action,
        fallback,
        false,
        press,
      );
    }

    setErrors((s) => {
      s[name] = true;
    });
    error(`failed to register ${name} as ${JSON.stringify(shortcut)}: ${e}`);

    // Put the previous binding back, once. If that fails too, the error
    // flag stays set and the user picks another key.
    const previous = shortcuts[name];
    if (fallback && previous && previous !== shortcut) {
      await registerShortcut(
        name,
        previous,
        global,
        action,
        false,
        false,
        press,
      );
      // Still report the key the user asked for as failed.
      setErrors((s) => {
        s[name] = true;
      });
    }
  }
};

const unregisterShortcut = async (shortcut: string | undefined) => {
  if (!shortcut) return;
  try {
    await unregister(shortcut);
  } catch (e) {
    error(`failed to unregister ${JSON.stringify(shortcut)}: ${e}`);
  }
};

export const updateShortcut = async (name: string, shortcut: string) => {
  const previous = shortcuts[name];
  await unregisterShortcut(previous);

  const h = handlers.get(name);
  if (!h) {
    error(`failed to find action for ${name}`);
    return;
  }

  await registerShortcut(
    name,
    shortcut,
    h.global,
    h.action,
    true,
    true,
    h.press,
  );
};

/**
 * `action` runs when the key is released. `press`, if given, runs when it
 * goes down, for keys that are held (the act-decoder).
 */
export const createShortcut = (
  name: string,
  shortcut: string,
  global: boolean,
  action: () => void,
  press?: () => void,
) => {
  onSettled(() => {
    const count = users.get(name) ?? 0;
    users.set(name, count + 1);
    if (count > 0) return;

    (async () => {
      // Only a key combination counts; anything else saved under this name
      // (an older build's data) falls back to the default.
      const saved = await store.get<unknown>(name);
      await registerShortcut(
        name,
        typeof saved === "string" && saved ? saved : shortcut,
        global,
        action,
        true,
        true,
        press,
      );
    })();

    return () => {
      const count = users.get(name) ?? 0;
      users.set(name, count - 1);
      if (count > 1) return;

      (async () => {
        const s = shortcuts[name];
        await unregisterShortcut(s);
        handlers.delete(name);
        users.delete(name);
      })();
    };
  });
};
