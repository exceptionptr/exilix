import { store } from "@/lib/Store";
import { listen } from "@tauri-apps/api/event";
import { error, info } from "@tauri-apps/plugin-log";
import { createStore, flush } from "solid-js";
import { invoke } from "@tauri-apps/api/core";

export interface Character {
  name: string;
  class: string;
  level: number;
}

export const [character, setCharacter] = createStore<Character>({
  name: "",
  class: "",
  level: 0,
});

let listening: Promise<() => void> | undefined;
let loading: Promise<void> | undefined;

export const initCharacterTracker = () => {
  loadCharacter();

  listening ??= listen<Character>("character-level-up", (e) => {
    setCharacter((s) => {
      if (s.name === "") {
        s.name = e.payload.name;
      }
      if (
        s.class === "" ||
        (s.name === s.name && e.payload.class !== s.class)
      ) {
        s.class = e.payload.class;
      }
      if (s.name === e.payload.name) {
        s.level = e.payload.level;
      }
    });
  }).catch((e) => {
    error(String(e));
    listening = undefined;
    return () => {};
  });
};

/**
 * Sets the character from the newest level-up line in Client.txt, so the
 * level is known at startup. Keeps a character the user named in settings
 * unless the log's newest level-up is that character.
 */
export const restoreCharacter = async (filePath: string) => {
  try {
    await loadCharacter();
    const up = await invoke<Character | null>("current_character", {
      filePath,
    });
    if (!up) return;
    if (character.name && character.name !== up.name) return;
    if (character.level >= up.level && character.class === up.class) return;
    info(`character from Client.txt: ${up.class} level ${up.level}`);
    setCharacter(() => ({ ...up }));
    flush();
    await saveCharacter();
  } catch (e) {
    error("reading character: " + e);
  }
};

export const stopCharacterTracker = async () => {
  const p = listening;
  listening = undefined;
  p?.then((unlisten) => unlisten());
  await saveCharacter();
};

export const setCharacterName = (name: string) => {
  setCharacter((s) => {
    s.name = name;
  });
};

export const setCharacterLevel = (level: number) => {
  setCharacter((s) => {
    s.level = level;
  });
};

const saveCharacter = async () => {
  await store.set("character", character);
  await store.save();
  info("character saved");
};

export const loadCharacter = () =>
  (loading ??= store
    .get<Character>("character")
    .then((s) => {
      if (s) setCharacter(() => s);
    })
    .catch((e) => {
      error(String(e));
      loading = undefined;
    }));

export const resetCharacter = () => {
  setCharacter((s) => {
    s.name = "";
    s.class = "";
    s.level = 0;
  });

  store.delete("character");
};
