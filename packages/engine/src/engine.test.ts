import { emptyDocument } from "@pcp/schema";
import { describe, expect, it } from "vitest";
import { MemoryStore } from "./store.js";

function harvestPack() {
  const store = new MemoryStore(
    emptyDocument({ gameId: "grain-test", name: "Grain test" }),
  );
  store.apply({
    op: "stock.upsert",
    stock: { id: "wheat-grain", name: "Wheat grain" },
  });
  store.apply({
    op: "fieldDef.upsert",
    fieldDef: {
      key: "soil-wetness",
      appliesTo: "site",
      type: "number",
      default: 0,
    },
  });
  store.apply({
    op: "fieldDef.upsert",
    fieldDef: {
      key: "pest-pressure",
      appliesTo: "site",
      type: "number",
      default: 0,
    },
  });
  store.apply({
    op: "site.upsert",
    site: {
      id: "wheat-field",
      name: "Wheat field",
      phases: ["sown", "ripe", "stubble"],
      state: {
        condition: 50,
        phase: "ripe",
        "pest-pressure": 2,
        "soil-wetness": 0,
      },
    },
  });
  store.apply({
    op: "process.upsert",
    process: {
      id: "harvest-wheat",
      name: "Harvest wheat",
      site: "wheat-field",
      outputs: [
        {
          stock: "wheat-grain",
          amount:
            "8 * (site.condition / 100) * (1 - 0.2 * site.pest-pressure)",
        },
      ],
      conditions: [{ expr: 'site.phase == "ripe"', mode: "required" }],
      effects: [{ path: "phase", op: "set", expr: '"stubble"' }],
    },
  });
  store.apply({
    op: "process.upsert",
    process: {
      id: "weed-field",
      name: "Weed field",
      site: "wheat-field",
      outputs: [],
      effects: [
        {
          path: "pest-pressure",
          op: "set",
          expr: "max(0, site.pest-pressure - 1)",
        },
        { path: "soil-wetness", op: "add", expr: 1 },
      ],
    },
  });
  return store;
}

describe("command engine", () => {
  it("upserts, removes, and merges", () => {
    const store = new MemoryStore();
    const up = store.apply({
      op: "stock.upsert",
      stock: { id: "wood", name: "Wood" },
    });
    expect(up.ok).toBe(true);
    expect(store.get().stocks[0]?.id).toBe("wood");

    const merged = store.apply({
      op: "document.merge",
      document: emptyDocument({
        gameId: "local",
        name: "Untitled pack",
        stocks: [
          { id: "wood", name: "Timber", tags: [], custom: {} },
          { id: "charcoal", name: "Charcoal", tags: [], custom: {} },
        ],
      }),
    });
    expect(merged.ok).toBe(true);
    expect(store.get().stocks.map((s) => s.id).sort()).toEqual([
      "charcoal",
      "wood",
    ]);
    expect(store.get().stocks.find((s) => s.id === "wood")?.name).toBe("Timber");

    const removed = store.apply({ op: "stock.remove", id: "charcoal" });
    expect(removed.ok).toBe(true);
    expect(store.get().stocks.map((s) => s.id)).toEqual(["wood"]);
  });

  it("rejects deleting core fields", () => {
    const store = new MemoryStore();
    const result = store.apply({ op: "fieldDef.remove", key: "id" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/core field/);
  });

  it("round-trips JSON", () => {
    const store = harvestPack();
    const json = JSON.parse(JSON.stringify(store.get()));
    const other = new MemoryStore();
    const replaced = other.apply({ op: "document.replace", document: json });
    expect(replaced.ok).toBe(true);
    expect(other.get()).toEqual(store.get());
  });

  it("previews 8 * site.condition/100 yield", () => {
    const store = harvestPack();
    store.apply({
      op: "site.upsert",
      site: {
        id: "wheat-field",
        name: "Wheat field",
        state: { condition: 50, phase: "ripe", "pest-pressure": 0 },
      },
    });
    const result = store.apply({
      op: "process.preview",
      preview: { processId: "harvest-wheat" },
    });
    expect(result.ok).toBe(true);
    if (!result.ok || !result.preview) throw new Error("expected preview");
    expect(result.preview.canRun).toBe(true);
    expect(result.preview.outputs[0]?.amount).toBe(4);
    expect(result.preview.formula["wheat-grain"]).toBe(
      "8 * (site.condition / 100) * (1 - 0.2 * site.pest-pressure)",
    );
  });

  it("rejects invalid formulas on write", () => {
    const store = new MemoryStore();
    const result = store.apply({
      op: "process.upsert",
      process: {
        id: "bad-yield",
        name: "Bad",
        outputs: [{ stock: "wood", amount: "8 *" }],
      },
    });
    expect(result.ok).toBe(false);
    expect(store.get().processes).toHaveLength(0);
  });

  it("weeding raises soil-wetness and lowers pest-pressure", () => {
    const store = harvestPack();
    const result = store.apply({
      op: "process.preview",
      preview: { processId: "weed-field" },
    });
    expect(result.ok).toBe(true);
    if (!result.ok || !result.preview) throw new Error("expected preview");
    expect(result.preview.nextState["pest-pressure"]).toBe(1);
    expect(result.preview.nextState["soil-wetness"]).toBe(1);
    expect(store.get().sites[0]?.state["pest-pressure"]).toBe(2);
  });

  it("process.apply refuses to write the type pack", () => {
    const store = harvestPack();
    const before = store.get().sites[0]?.state["pest-pressure"];
    const result = store.apply({
      op: "process.apply",
      preview: { processId: "weed-field" },
    });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected refusal");
    expect(result.error).toMatch(/scenario\.start/);
    expect(store.get().sites[0]?.state["pest-pressure"]).toBe(before);
  });

  it("required condition blocks harvest when not ripe", () => {
    const store = harvestPack();
    const result = store.apply({
      op: "process.preview",
      preview: {
        processId: "harvest-wheat",
        siteState: { phase: "sown" },
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok || !result.preview) throw new Error("expected preview");
    expect(result.preview.canRun).toBe(false);
    expect(result.preview.nextState.phase).toBe("sown");
  });
});
