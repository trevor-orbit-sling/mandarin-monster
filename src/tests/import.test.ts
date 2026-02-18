import { describe, expect, it } from "vitest";
import { dueDaysFromMastery } from "@/lib/import/hanzihero";

describe("dueDaysFromMastery", () => {
  it("maps mastery bands correctly", () => {
    expect(dueDaysFromMastery(95)).toBe(30);
    expect(dueDaysFromMastery(75)).toBe(14);
    expect(dueDaysFromMastery(50)).toBe(3);
    expect(dueDaysFromMastery(10)).toBe(0);
    expect(dueDaysFromMastery(null)).toBe(0);
  });
});
