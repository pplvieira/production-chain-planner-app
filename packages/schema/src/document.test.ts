import { describe, expect, it } from "vitest";
import { emptyDocument, parseDocument } from "./document.js";

describe("game document v3", () => {
  it("round-trips JSON", () => {
    const doc = emptyDocument({
      gameId: "test-pack",
      name: "Test",
      stocks: [{ id: "wood", name: "Wood", tags: [], custom: {} }],
    });
    const json = JSON.parse(JSON.stringify(doc));
    expect(parseDocument(json)).toEqual(doc);
  });

  it("rejects non-kebab ids", () => {
    expect(() =>
      parseDocument({
        ...emptyDocument(),
        stocks: [{ id: "WheatGrain", name: "Wheat" }],
      }),
    ).toThrow();
  });
});
