import { describe, expect, it } from "vitest";
import { emptyDocument } from "./document.js";
import {
  emptyScenario,
  emptyWorkspaceBlob,
  unwrapWorkspace,
} from "./scenario.js";

describe("workspace blob", () => {
  it("unwraps a raw game-pack into a blob", () => {
    const pack = emptyDocument({ gameId: "wood-grain", name: "Wood" });
    const blob = unwrapWorkspace(pack);
    expect(blob.dataType).toBe("workspace-blob");
    expect(blob.pack.gameId).toBe("wood-grain");
    expect(blob.scenarios).toEqual([]);
  });

  it("round-trips a blob with a scenario", () => {
    const blob = emptyWorkspaceBlob(
      emptyDocument({ gameId: "wood-grain", name: "Wood" }),
    );
    blob.scenarios.push(emptyScenario({ id: "run", name: "Run" }));
    blob.activeScenarioId = "run";
    const again = unwrapWorkspace(JSON.parse(JSON.stringify(blob)));
    expect(again.activeScenarioId).toBe("run");
    expect(again.scenarios[0]?.id).toBe("run");
  });
});
