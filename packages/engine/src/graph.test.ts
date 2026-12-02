import { parseDocument } from "@pcp/schema";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildGraph, listSeriesFields, seriesForField } from "./graph.js";

const sample = parseDocument(
  JSON.parse(
    readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), "../../../samples/wood-grain.json"),
      "utf8",
    ),
  ),
);

describe("process graph", () => {
  it("keeps brew inputs as pack stocks when defined", () => {
    const graph = buildGraph(sample);
    const hops = graph.nodes.find((n) => n.entityId === "hops");
    const barrel = graph.nodes.find((n) => n.entityId === "barrel");
    const ale = graph.nodes.find((n) => n.entityId === "wheat-ale");
    expect(hops?.kind).toBe("stock");
    expect(barrel?.kind).toBe("stock");
    expect(ale?.kind).toBe("stock");
    expect(
      graph.edges.some(
        (e) => e.source === "stock:hops" && e.target === "process:brew-wheat-ale",
      ),
    ).toBe(true);
  });

  it("keeps known wood/charcoal as stocks, not external", () => {
    const graph = buildGraph(sample);
    expect(graph.nodes.find((n) => n.id === "stock:wood")?.kind).toBe("stock");
    expect(graph.nodes.find((n) => n.id === "stock:charcoal")?.kind).toBe(
      "stock",
    );
    expect(graph.nodes.find((n) => n.id === "site:wheat-field")?.kind).toBe(
      "site",
    );
    expect(graph.nodes.find((n) => n.id === "site:woodlot")?.kind).toBe("site");
  });
});

describe("dashboard series", () => {
  it("lists duration from the pack, not hardcoded item names", () => {
    expect(listSeriesFields(sample)).toContain("duration");
    const duration = seriesForField(sample, "duration");
    const ids = duration.map((p) => p.id);
    expect(ids).toContain("brew-wheat-ale");
    expect(ids).toContain("charcoal-earth-clamp");
    expect(ids).toContain("mill-flour");
    expect(duration.find((p) => p.id === "charcoal-earth-clamp")?.value).toBe(
      48,
    );
  });
});
