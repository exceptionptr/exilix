import { load } from "@tauri-apps/plugin-store";
import { info } from "@tauri-apps/plugin-log";
import { migrateStore } from "./StoreMigrations";

export const store = await load("store.json", { autoSave: false });

// Before any module reads the store (they all await this one).
const migrated = await migrateStore(store);
if (migrated.length > 0) {
  await store.save();
  info(`store migrated: ${migrated.join("; ")}`);
}
