// Minimal types for the parts of `bun:test` these tests use. This avoids a
// dependency on @types/bun. Extend it when a test needs more of the API.
declare module "bun:test" {
  type Fn = () => void | Promise<void>;
  interface TestFn {
    (name: string, fn: Fn): void;
    failing(name: string, fn: Fn): void;
    todo(name: string, fn?: Fn): void;
    skip(name: string, fn: Fn): void;
  }
  export const test: TestFn;
  export const it: TestFn;
  export function describe(name: string, fn: () => void): void;
  export function beforeAll(fn: Fn): void;
  export function afterAll(fn: Fn): void;
  export function beforeEach(fn: Fn): void;
  export function afterEach(fn: Fn): void;
  export function setSystemTime(now?: Date | number): void;
  export function mock<T extends (...args: never[]) => unknown>(fn?: T): T;
  export namespace mock {
    function module(path: string, factory: () => Record<string, unknown>): void;
  }

  interface Matchers {
    not: Matchers;
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toBeCloseTo(expected: number, digits?: number): void;
    toBeLessThan(expected: number): void;
    toBeGreaterThan(expected: number): void;
    toBeLessThanOrEqual(expected: number): void;
    toBeUndefined(): void;
    toBeNull(): void;
    toContain(expected: unknown): void;
    toHaveProperty(key: string): void;
    toThrow(): void;
  }
  interface Expect {
    (actual: unknown): Matchers;
    arrayContaining(items: unknown[]): unknown;
  }
  export const expect: Expect;
}

interface ImportMeta {
  /** Directory of the current file (Bun). */
  readonly dir: string;
}
