import { emptyDocument } from "@pcp/schema";
import { describe, expect, it } from "vitest";
import { dumpMarkdown } from "./dump.js";

describe("dumpMarkdown", () => {
  it("inlines formulas and ids for an agent", () => {
    const md = dumpMarkdown(
      emptyDocument({
        gameId: "grain-test",
        name: "Grain test",
        stocks: [{ id: "wheat-grain", name: "Wheat grain", tags: [], custom: {} }],
        processes: [
          {
            id: "harvest-wheat",
            name: "Harvest wheat",
            tags: [],
            requiredIn: [],
            optionalIn: [],
            outputs: [
              { stock: "wheat-grain", amount: "8 * (site.condition / 100)" },
            ],
            conditions: [],
            effects: [],
            custom: {},
          },
        ],
      }),
    );
    expect(md).toContain("# Grain test");
    expect(md).toContain("wheat-grain");
    expect(md).toContain("`8 * (site.condition / 100)`");
    expect(md).toContain("### harvest-wheat");
  });
});
