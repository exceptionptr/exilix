import { afterAll, expect, setSystemTime, test } from "bun:test";
import { RateLimiter } from "@/components/Price/utils/RateLimiter";

afterAll(() => setSystemTime());

test("allows 5 requests per 10 s, then reports the wait", () => {
  const start = new Date("2026-12-13T12:00:00Z").getTime();
  setSystemTime(start);
  for (let i = 0; i < 5; i++) expect(RateLimiter()).toBe(0);

  setSystemTime(start + 4_000);
  expect(RateLimiter()).toBe(6_000);

  setSystemTime(start + 10_001);
  expect(RateLimiter()).toBe(0);
});
