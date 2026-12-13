import { expect, test } from "bun:test";
import { guideHidden } from "@/components/Zone/utils/Fade";

const base = { fade: true, faded: true, interactive: false, areaCode: "G1_2" };

test("hidden after the fade time in a zone", () => {
  expect(guideHidden(base)).toBe(true);
});

test("shown when fading is off, before the fade time, or interactive", () => {
  expect(guideHidden({ ...base, fade: false })).toBe(false);
  expect(guideHidden({ ...base, faded: false })).toBe(false);
  expect(guideHidden({ ...base, interactive: true })).toBe(false);
});

test("always shown in towns and hideouts (as in Exile UI)", () => {
  expect(guideHidden({ ...base, areaCode: "G1_town" })).toBe(false);
  expect(guideHidden({ ...base, areaCode: "HideoutFelled" })).toBe(false);
});
