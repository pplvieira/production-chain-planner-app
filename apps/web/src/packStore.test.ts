import { emptyDocument } from "@pcp/schema";
import { describe, expect, it, vi } from "vitest";
import { memoryPersist } from "./idb";
import { isBlankPack } from "./io";
import { createPackStore } from "./packStore";
import { sampleDocument } from "./samplePack";

describe("pack store commands", () => {
  it("seeds wood-grain when persist is empty, then keeps edits on reload", async () => {
    const persist = memoryPersist();
    const store = createPackStore(persist);
    await store.getState().hydrate();
    expect(isBlankPack(store.getState().document)).toBe(false);
    expect(store.getState().document.gameId).toBe("wood-grain");
    expect(store.getState().scenario.id).toBe("demo-run");
    expect(store.getState().scenario.sites.map((s) => s.id)).toContain(
      "field-north",
    );
    expect(store.getState().document.stocks.map((s) => s.id)).toContain("flour");
    expect(store.getState().document.sites.map((s) => s.id)).toContain(
      "brewery",
    );

    const added = store.getState().dispatch({
      op: "stock.upsert",
      stock: { id: "ash", name: "Ash" },
    });
    expect(added.ok).toBe(true);

    const reloaded = createPackStore(persist);
    await reloaded.getState().hydrate();
    expect(reloaded.getState().document.stocks.map((s) => s.id)).toContain("ash");
    expect(reloaded.getState().document.stocks.map((s) => s.id)).toContain(
      "wheat-grain",
    );
  });

  it("loadSampleWorkspace replaces pack and demo run", async () => {
    const persist = memoryPersist();
    const store = createPackStore(persist);
    await store.getState().hydrate();
    store.getState().dispatch({
      op: "stock.upsert",
      stock: { id: "ash", name: "Ash" },
    });
    store.getState().loadSampleWorkspace();
    expect(store.getState().document.stocks.map((s) => s.id)).not.toContain(
      "ash",
    );
    expect(store.getState().scenario.id).toBe("demo-run");
    expect(store.getState().scenario.loopingSites).toContain("field-north");
    expect(store.getState().tab).toBe("run");
  });

  it("adds a stock through stock.upsert", async () => {
    const persist = memoryPersist(sampleDocument());
    const store = createPackStore(persist);
    await store.getState().hydrate();
    const result = store.getState().dispatch({
      op: "stock.upsert",
      stock: { id: "ash", name: "Ash" },
    });
    expect(result.ok).toBe(true);
    expect(store.getState().document.stocks.map((s) => s.id)).toContain("ash");
  });

  it("previews harvest 6.4; scenario harvest writes instance not pack", async () => {
    const persist = memoryPersist(sampleDocument());
    const store = createPackStore(persist);
    await store.getState().hydrate();
    const preview = store.getState().dispatch({
      op: "process.preview",
      preview: { processId: "harvest-wheat" },
    });
    expect(preview.ok).toBe(true);
    if (!preview.ok || !preview.preview) throw new Error("preview");
    expect(preview.preview.outputs[0]?.amount).toBeCloseTo(6.4);

    expect(
      store.getState().dispatchScenario({
        op: "scenario.spawnSite",
        type: "wheat-field",
        id: "field-a",
      }).ok,
    ).toBe(true);
    const started = store.getState().dispatchScenario({
      op: "scenario.start",
      processId: "harvest-wheat",
      siteInstanceId: "field-a",
    });
    expect(started.ok).toBe(true);
    expect(
      store.getState().scenario.sites.find((s) => s.id === "field-a")?.state
        .phase,
    ).toBe("stubble");
    expect(
      store.getState().document.sites.find((s) => s.id === "wheat-field")?.state
        .phase,
    ).toBe("ripe");
  });

  it("hydrates a raw game-pack blob fallback", async () => {
    const persist = memoryPersist(sampleDocument());
    const store = createPackStore(persist);
    await store.getState().hydrate();
    expect(store.getState().document.gameId).toBe("wood-grain");
    expect(store.getState().scenario.id).toBe("demo-run");
  });

  it("asks the engine to merge rather than clobber when merging", async () => {
    const persist = memoryPersist(sampleDocument());
    const store = createPackStore(persist);
    await store.getState().hydrate();
    store.getState().dispatch({
      op: "document.merge",
      document: emptyDocument({
        gameId: "wood-grain",
        name: "Wood and grain sample",
        stocks: [{ id: "ash", name: "Ash", tags: [], custom: {} }],
      }),
    });
    const ids = store.getState().document.stocks.map((s) => s.id);
    expect(ids).toContain("wood");
    expect(ids).toContain("ash");
  });

  it("does not call cloudSave while mode is local", async () => {
    const save = vi.fn(async () => undefined);
    const store = createPackStore(memoryPersist(sampleDocument()), {
      cloudSave: save,
      debounceMs: 5,
    });
    await store.getState().hydrate();
    store.getState().dispatch({
      op: "stock.upsert",
      stock: { id: "ash", name: "Ash" },
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(store.getState().mode).toBe("local");
    expect(save).not.toHaveBeenCalled();
  });

  it("debounces cloudSave after connectHosted", async () => {
    vi.useFakeTimers();
    const save = vi.fn(async () => undefined);
    const store = createPackStore(memoryPersist(sampleDocument()), {
      cloudSave: save,
      debounceMs: 40,
    });
    await store.getState().hydrate();
    store.getState().connectHosted({
      workspaceId: "ws-1",
      workspaceName: "Test pack",
    });
    store.getState().dispatch({
      op: "stock.upsert",
      stock: { id: "ash", name: "Ash" },
    });
    expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(40);
    expect(save).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
