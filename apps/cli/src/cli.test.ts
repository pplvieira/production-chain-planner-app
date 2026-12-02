import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { runCli, type CliIo } from "./cli.js";

const samplePath = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../samples/wood-grain.json",
);

function memoryIo(files: Record<string, string>): {
  io: CliIo;
  out: string[];
  err: string[];
} {
  const out: string[] = [];
  const err: string[] = [];
  const store = files;
  return {
    out,
    err,
    io: {
      read: (path) => {
        if (!(path in store)) throw new Error(`missing file ${path}`);
        return store[path];
      },
      write: (path, contents) => {
        store[path] = contents;
      },
      exists: (path) => path in store,
      stdout: (text) => {
        out.push(text);
      },
      stderr: (text) => {
        err.push(text);
      },
    },
  };
}

describe("pcp CLI", () => {
  it("accepts a leading -- before --file (pnpm separator)", () => {
    const json = readFileSync(samplePath, "utf8");
    const files: Record<string, string> = { "pack.json": json };
    const { io } = memoryIo(files);
    expect(
      runCli(
        [
          "--",
          "--file",
          "pack.json",
          "scenario",
          "set-pile",
          "--stock",
          "wood",
          "--amount",
          "20",
        ],
        io,
      ),
    ).toBe(0);
    const saved = JSON.parse(files["pack.scenario.json"]);
    expect(saved.piles.wood).toBe(20);
  });

  it("dumps the wood-grain sample as agent-readable markdown", () => {
    const json = readFileSync(samplePath, "utf8");
    const { io, out } = memoryIo({ "pack.json": json });
    const code = runCli(["dump"], io);
    expect(code).toBe(0);
    const md = out.join("");
    expect(md).toContain("# Wood, grain & hearth");
    expect(md).toContain("harvest-wheat");
    expect(md).toContain("charcoal-earth-clamp");
    expect(md).toContain("8 * (site.condition / 100)");
  });

  it("round-trips import then export v3", () => {
    const json = readFileSync(samplePath, "utf8");
    const files: Record<string, string> = { "in.json": json };
    const { io, err } = memoryIo(files);
    const imported = runCli(["--file", "pack.json", "import", "in.json", "--mode", "replace"], io);
    expect(imported).toBe(0);
    expect(err).toEqual([]);
    const exported = runCli(["--file", "pack.json", "export", "out.json", "--format", "v3"], io);
    expect(exported).toBe(0);
    const round = JSON.parse(files["out.json"] ?? files["pack.json"]);
    expect(round.gameId).toBe("wood-grain");
    expect(round.processes.map((p: { id: string }) => p.id)).toContain(
      "harvest-wheat",
    );
  });

  it("exports java type registries and pcc text from wood-grain", () => {
    const json = readFileSync(samplePath, "utf8");
    const files: Record<string, string> = { "pack.json": json };
    const { io } = memoryIo(files);
    expect(runCli(["export", "java.json", "--format", "java"], io)).toBe(0);
    const java = JSON.parse(files["java.json"]);
    expect(java.items.Wood.name).toBe("Wood");
    expect(java.buildings.buildings[0].type).toBe("ProductionBuildingType");
    expect(JSON.stringify(java)).not.toContain("Instance");

    expect(runCli(["export", "chain.txt", "--format", "pcc-txt"], io)).toBe(0);
    expect(files["chain.txt"]).toContain("3,charcoal;48;charcoal-earth-clamp;10,wood");
  });

  it("imports a v1 JSON pack as v3 types", () => {
    const v1 = {
      dataType: "full-state",
      items: [{ id: "wood", name: "Wood" }],
      recipes: [
        {
          id: "chop",
          name: "Chop",
          duration: 1,
          ingredients: [],
          outputs: [{ item: "wood", amount: 1 }],
        },
      ],
    };
    const files: Record<string, string> = {
      "pack.json": JSON.stringify({
        dataType: "game-pack",
        formatVersion: 3,
        gameId: "local",
        name: "Untitled",
      }),
      "legacy.json": JSON.stringify(v1),
    };
    const { io } = memoryIo(files);
    expect(
      runCli(["--file", "pack.json", "import", "legacy.json", "--mode", "replace"], io),
    ).toBe(0);
    const doc = JSON.parse(files["pack.json"]);
    expect(doc.stocks.map((s: { id: string }) => s.id)).toContain("wood");
    expect(doc.processes.map((p: { id: string }) => p.id)).toContain("chop");
  });

  it("adds a stock and previews harvest yield", () => {
    const json = readFileSync(samplePath, "utf8");
    const { io, out } = memoryIo({ "pack.json": json });
    expect(
      runCli(["stock", "add", "--id", "ash", "--name", "Ash"], io),
    ).toBe(0);
    expect(runCli(["process", "preview", "--id", "harvest-wheat"], io)).toBe(0);
    const preview = JSON.parse(out.join(""));
    expect(preview.canRun).toBe(true);
    expect(preview.outputs[0].amount).toBeCloseTo(6.4);
  });

  it("process apply points at scenario.start and leaves the pack unchanged", () => {
    const json = readFileSync(samplePath, "utf8");
    const files: Record<string, string> = { "pack.json": json };
    const { io, err } = memoryIo(files);
    expect(runCli(["process", "apply", "--id", "weed-field"], io)).toBe(1);
    expect(err.join("")).toMatch(/scenario start/);
    const saved = JSON.parse(files["pack.json"]);
    const field = saved.sites.find((s: { id: string }) => s.id === "wheat-field");
    expect(field.state.phase).toBe("ripe");
  });

  it("scenario spawn + start harvest writes instance state, not the pack", () => {
    const json = readFileSync(samplePath, "utf8");
    const files: Record<string, string> = { "pack.json": json };
    const { io } = memoryIo(files);
    expect(
      runCli(
        ["scenario", "spawn", "--type", "wheat-field", "--id", "field-a"],
        io,
      ),
    ).toBe(0);
    expect(
      runCli(
        ["scenario", "start", "--id", "harvest-wheat", "--site", "field-a"],
        io,
      ),
    ).toBe(0);
    const scenario = JSON.parse(files["pack.scenario.json"]);
    expect(scenario.sites[0].state.phase).toBe("stubble");
    expect(scenario.piles["wheat-grain"]).toBeCloseTo(6.4);
    const pack = JSON.parse(files["pack.json"]);
    expect(
      pack.sites.find((s: { id: string }) => s.id === "wheat-field").state.phase,
    ).toBe("ripe");
  });
});
