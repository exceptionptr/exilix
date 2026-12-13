// Preloaded by `bun test` (see bunfig.toml). Replaces the Tauri JS packages,
// which need the app's IPC bridge, with inert stand-ins so pure modules can
// be imported in tests. Tests that care about a call can spy on these.
import { mock } from "bun:test";

const noop = async () => {};

mock.module("@tauri-apps/plugin-log", () => ({
  trace: noop,
  debug: noop,
  info: noop,
  warn: noop,
  error: noop,
  attachConsole: noop,
}));

mock.module("@tauri-apps/plugin-http", () => ({
  fetch: () => Promise.reject(new Error("network is disabled in tests")),
}));

const core = await import("@tauri-apps/api/core");
mock.module("@tauri-apps/api/core", () => ({
  ...core,
  invoke: () => Promise.reject(new Error("invoke is disabled in tests")),
}));

class MemoryStore {
  private data = new Map<string, unknown>();
  async get(key: string) {
    return this.data.get(key);
  }
  async set(key: string, value: unknown) {
    this.data.set(key, value);
  }
  async save() {}
}

mock.module("@tauri-apps/plugin-store", () => ({
  load: async () => new MemoryStore(),
  LazyStore: MemoryStore,
}));
