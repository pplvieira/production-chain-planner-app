import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseDocument } from "@pcp/schema";
import { documentFromJava, documentToJava } from "./java.js";
import { ingestSource } from "./ingest.js";
import { documentFromPcc, documentToPcc, parsePccText } from "./pcc.js";
import { documentFromV1 } from "./v1.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const sample = parseDocument(
  JSON.parse(readFileSync(join(root, "samples/wood-grain.json"), "utf8")),
);

const pccMini = `# plates
ironingot; 1; smelter;ironore
1,hydrogen+2,refinedoil;4;refinery;2,oil
`;

const v1Mini = {
  dataType: "full-state",
  formatVersion: 2,
  name: "Legacy mill",
  items: [
    { id: "wood", name: "Wood", ticker: "WOD", category: "fuel" },
    { id: "charcoal", name: "Charcoal", category: "fuel" },
  ],
  buildings: [{ id: "kiln", name: "Kiln", category: "Basic kiln" }],
  recipes: [
    {
      id: "charcoal",
      name: "Charcoal",
      category: "Basic kiln",
      duration: 48,
      ingredients: [{ item: "wood", amount: 10 }],
      outputs: [{ item: "charcoal", amount: 3, probability: 1 }],
    },
  ],
  workers: [{ id: "labor-hours", name: "Labor hours" }],
};

describe("PCC converter", () => {
  it("parses multi-output dsp lines and shared factories", () => {
    const rows = parsePccText(pccMini);
    expect(rows).toHaveLength(2);
    expect(rows[1]?.outputs).toEqual([
      { stock: "hydrogen", amount: 1 },
      { stock: "refinedoil", amount: 2 },
    ]);
    expect(rows[1]?.ingredients[0]).toEqual({ stock: "oil", amount: 2 });

    const doc = documentFromPcc(pccMini, { gameId: "dsp", name: "DSP mini" });
    expect(doc.sites.map((s) => s.id)).toEqual(["smelter", "refinery"]);
    expect(doc.processes).toHaveLength(2);
    expect(
      doc.processes.filter((p) => p.sites.includes("smelter")),
    ).toHaveLength(1);
    expect(doc.stocks.map((s) => s.id)).toEqual(
      expect.arrayContaining(["ironingot", "ironore", "hydrogen", "oil"]),
    );
  });

  it("round-trips wood-grain numeric recipes through pcc text", () => {
    const text = documentToPcc(sample);
    expect(text).toContain("3,charcoal;48;charcoal-earth-clamp;10,wood");
    expect(text).toContain("harvest-wheat wheat-grain expr:");
    const back = documentFromPcc(text, { gameId: "wood-grain", name: sample.name });
    const charcoal = back.processes.find((p) =>
      p.sites.includes("charcoal-earth-clamp"),
    );
    expect(charcoal?.requiredIn[0]).toEqual({ stock: "wood", amount: 10 });
    expect(charcoal?.outputs[0]).toEqual({ stock: "charcoal", amount: 3 });
  });
});

describe("v1 converter", () => {
  it("maps items, buildings, recipes, and workers to types (no instances)", () => {
    const doc = documentFromV1(v1Mini);
    expect(doc.stocks.map((s) => s.id)).toEqual(
      expect.arrayContaining(["wood", "charcoal", "labor-hours"]),
    );
    expect(doc.stocks.find((s) => s.id === "labor-hours")?.tags).toContain("labor");
    expect(doc.sites[0]?.id).toBe("kiln");
    const process = doc.processes.find((p) => p.id === "charcoal");
    expect(process?.sites).toEqual(["kiln"]);
    expect(process?.requiredIn[0]?.amount).toBe(10);
    expect(process?.outputs[0]?.amount).toBe(3);
  });
});

describe("Java converter", () => {
  it("exports type registries, not building instances", () => {
    const java = documentToJava(sample);
    expect(java.items.Wood?.name).toBe("Wood");
    expect(java.recipes.some((r) => r.name === "Harvest wheat")).toBe(true);
    const harvest = java.recipes.find((r) => r.name === "Harvest wheat");
    expect(harvest?.outputslist[0]?.countExpr).toContain("site.condition");
    expect(harvest?.outputslist[0]?.count).toBe(0);
    const field = java.buildings.buildings.find((b) => b.name === "Wheat field");
    expect(field?.type).toBe("ProductionBuildingType");
    expect(field?.defaultState?.phase).toBe("ripe");
    expect(field?.phases).toContain("stubble");
    expect(JSON.stringify(java)).not.toContain("ProductionBuildingInstance");
  });

  it("reimports Java types as a definition pack", () => {
    const java = documentToJava(sample);
    const back = documentFromJava(java, { gameId: "wood-grain", name: sample.name });
    expect(back.stocks.map((s) => s.id)).toContain("wood");
    expect(back.sites.some((s) => s.id === "wheat-field")).toBe(true);
    const harvest = back.processes.find((p) => p.id === "harvest-wheat");
    expect(String(harvest?.outputs[0]?.amount)).toContain("site.condition");
  });
});

describe("ingestSource", () => {
  it("detects v3, v1, pcc, and java", () => {
    expect(ingestSource(JSON.stringify(sample), "wood-grain.json").kind).toBe("v3");
    expect(ingestSource(JSON.stringify(v1Mini), "legacy.json").kind).toBe("v1");
    expect(ingestSource(pccMini, "dsp.txt").kind).toBe("pcc");
    const java = ingestSource(JSON.stringify(documentToJava(sample)), "java.json");
    expect(java.kind).toBe("java");
  });
});
