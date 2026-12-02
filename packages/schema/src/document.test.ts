import { describe, expect, it } from "vitest";
import {
  emptyDocument,
  parseDocument,
  processFitsSiteType,
  processNeedsSite,
} from "./document.js";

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

  it("migrates legacy process.site into sites[]", () => {
    const doc = parseDocument({
      ...emptyDocument({ gameId: "legacy", name: "Legacy" }),
      processes: [
        {
          id: "smelt",
          name: "Smelt",
          site: "smelter",
          requiredIn: [],
          optionalIn: [],
          outputs: [],
          conditions: [],
          effects: [],
          custom: {},
        },
      ],
    });
    expect(doc.processes[0]?.sites).toEqual(["smelter"]);
    expect(processNeedsSite(doc.processes[0]!)).toBe(true);
    expect(processFitsSiteType(doc.processes[0]!, "smelter")).toBe(true);
    expect(processFitsSiteType(doc.processes[0]!, "forge")).toBe(false);
  });

  it("treats anySite as fitting every site type", () => {
    const idle = parseDocument({
      ...emptyDocument({ gameId: "idle-pack", name: "Idle" }),
      processes: [
        {
          id: "idle",
          name: "Idle",
          anySite: true,
          duration: 1,
          requiredIn: [],
          optionalIn: [],
          outputs: [],
          conditions: [],
          effects: [],
          custom: {},
        },
      ],
    }).processes[0]!;
    expect(processNeedsSite(idle)).toBe(true);
    expect(processFitsSiteType(idle, "woodlot")).toBe(true);
    expect(processFitsSiteType(idle, "brewery")).toBe(true);
  });
});
