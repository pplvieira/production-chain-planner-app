import {
  emptyScenario,
  emptyWorkspaceBlob,
  parseDocument,
} from "@pcp/schema";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  clearPack,
  loadPack,
  loadWorkspace,
  savePack,
  saveWorkspace,
} from "./idb";

const sample = parseDocument(
  JSON.parse(
    readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), "../../../samples/wood-grain.json"),
      "utf8",
    ),
  ),
);

afterEach(async () => {
  await clearPack();
});

describe("IndexedDB pack persist", () => {
  it("round-trips a Game Document via pack helpers", async () => {
    await savePack(sample);
    const loaded = await loadPack();
    expect(loaded?.gameId).toBe("wood-grain");
    expect(loaded?.processes.map((p) => p.id)).toContain("harvest-wheat");
  });

  it("saves a workspace blob and keeps scenarios", async () => {
    const blob = emptyWorkspaceBlob(sample);
    blob.scenarios.push(emptyScenario({ id: "run", name: "Run", piles: { wood: 10 } }));
    blob.activeScenarioId = "run";
    await saveWorkspace(blob);
    const loaded = await loadWorkspace();
    expect(loaded?.dataType).toBe("workspace-blob");
    expect(loaded?.scenarios[0]?.piles.wood).toBe(10);
  });

  it("returns null after clear", async () => {
    await savePack(sample);
    await clearPack();
    expect(await loadPack()).toBeNull();
  });
});
