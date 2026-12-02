import { describe, expect, it } from "vitest";
import { ExprError, evalFormula, parseFormula } from "./expr.js";

const ctx = {
  site: { condition: 80, "pest-pressure": 1, phase: "ripe" },
  env: { frost: false, rain: 2 },
};

describe("formula language", () => {
  it("parses arithmetic and kebab paths", () => {
    expect(
      evalFormula(
        "8 * (site.condition / 100) * (1 - 0.2 * site.pest-pressure)",
        ctx,
      ),
    ).toBeCloseTo(5.12);
  });

  it("evaluates boolean conditions", () => {
    expect(
      evalFormula('site.phase == "ripe" and env.frost == false', ctx),
    ).toBe(true);
  });

  it("supports min max clamp", () => {
    expect(evalFormula("max(0, site.pest-pressure - 2)", ctx)).toBe(0);
    expect(evalFormula("clamp(site.condition, 0, 50)", ctx)).toBe(50);
  });

  it("rejects trailing junk", () => {
    expect(() => parseFormula("8 *")).toThrow(ExprError);
  });

  it("supports random.random and random.randint with injected rng", () => {
    let n = 0;
    const sequence = [0.0, 0.999999, 0.5];
    const __random = () => sequence[n++] ?? 0;
    expect(evalFormula("random.random()", { __random })).toBe(0);
    expect(evalFormula("random.randint(1, 3)", { __random })).toBe(3);
    expect(evalFormula("random.randint(10, 20)", { __random })).toBe(15);
  });

  it("reads clock and env together", () => {
    expect(
      evalFormula("clock + env.rain", { ...ctx, clock: 12 }),
    ).toBe(14);
  });
});
