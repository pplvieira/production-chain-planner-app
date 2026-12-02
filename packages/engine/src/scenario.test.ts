import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseDocument } from "@pcp/schema";
import { describe, expect, it } from "vitest";
import { ScenarioStore, createScenario } from "./scenario.js";

const sample = parseDocument(
  JSON.parse(
    readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), "../../../samples/wood-grain.json"),
      "utf8",
    ),
  ),
);

describe("scenario runtime", () => {
  it("harvest writes instance state, not the type pack", () => {
    const pack = structuredClone(sample);
    const store = new ScenarioStore(createScenario("run", "Run"));
    expect(
      store.apply(pack, { op: "scenario.spawnSite", type: "wheat-field", id: "field-a" }).ok,
    ).toBe(true);
    expect(
      store.apply(pack, { op: "scenario.spawnSite", type: "wheat-field", id: "field-b" }).ok,
    ).toBe(true);

    const started = store.apply(pack, {
      op: "scenario.start",
      processId: "harvest-wheat",
      siteInstanceId: "field-a",
    });
    expect(started.ok).toBe(true);

    const run = store.get();
    const a = run.sites.find((s) => s.id === "field-a");
    const b = run.sites.find((s) => s.id === "field-b");
    expect(a?.state.phase).toBe("stubble");
    expect(b?.state.phase).toBe("ripe");
    expect(pack.sites.find((s) => s.id === "wheat-field")?.state.phase).toBe("ripe");
    expect(run.piles["wheat-grain"]).toBeCloseTo(6.4);
  });

  it("charcoal consumes wood at start and yields after duration", () => {
    const pack = structuredClone(sample);
    const store = new ScenarioStore(createScenario("run", "Run"));
    store.apply(pack, { op: "scenario.setPile", stock: "wood", amount: 20 });
    store.apply(pack, {
      op: "scenario.spawnSite",
      type: "charcoal-earth-clamp",
      id: "clamp-1",
    });

    const started = store.apply(pack, {
      op: "scenario.start",
      processId: "charcoal-earth-clamp",
      siteInstanceId: "clamp-1",
    });
    expect(started.ok).toBe(true);
    expect(store.get().piles.wood).toBe(10);
    expect(store.get().jobs).toHaveLength(1);
    expect(store.get().jobs[0]?.remaining).toBe(48);

    const played = store.apply(pack, { op: "scenario.play", steps: 48 });
    expect(played.ok).toBe(true);
    expect(store.get().clock).toBe(48);
    expect(store.get().jobs).toHaveLength(0);
    expect(store.get().piles.charcoal).toBe(3);
    expect(store.get().sites[0]?.state.condition).toBe(99);
  });

  it("refuses harvest when the instance is not ripe", () => {
    const pack = structuredClone(sample);
    const store = new ScenarioStore(createScenario("run", "Run"));
    store.apply(pack, { op: "scenario.spawnSite", type: "wheat-field", id: "field-a" });
    const sown = store.get();
    sown.sites[0]!.state.phase = "sown";
    store.apply(pack, { op: "scenario.replace", scenario: sown });

    const started = store.apply(pack, {
      op: "scenario.start",
      processId: "harvest-wheat",
      siteInstanceId: "field-a",
    });
    expect(started.ok).toBe(false);
    if (started.ok) throw new Error("expected refusal");
    expect(started.error).toMatch(/cannot start harvest-wheat/);
    expect(pack.sites.find((s) => s.id === "wheat-field")?.state.phase).toBe("ripe");
  });

  it("setSiteState edits the instance without touching the type pack", () => {
    const pack = structuredClone(sample);
    const store = new ScenarioStore(createScenario("run", "Run"));
    store.apply(pack, {
      op: "scenario.spawnSite",
      type: "wheat-field",
      id: "field-a",
    });
    const edited = store.apply(pack, {
      op: "scenario.setSiteState",
      id: "field-a",
      key: "pest-pressure",
      value: 0,
    });
    expect(edited.ok).toBe(true);
    expect(store.get().sites[0]?.state["pest-pressure"]).toBe(0);
    expect(
      pack.sites.find((s) => s.id === "wheat-field")?.state["pest-pressure"],
    ).toBe(1);
  });

  it("does not record pile history when starting a timed job", () => {
    const pack = structuredClone(sample);
    const store = new ScenarioStore(createScenario("run", "Run"));
    store.apply(pack, { op: "scenario.setPile", stock: "wood", amount: 20 });
    store.apply(pack, {
      op: "scenario.spawnSite",
      type: "charcoal-earth-clamp",
      id: "clamp-1",
    });
    const started = store.apply(pack, {
      op: "scenario.start",
      processId: "charcoal-earth-clamp",
      siteInstanceId: "clamp-1",
    });
    expect(started.ok).toBe(true);
    expect(store.get().history).toHaveLength(0);
    expect(store.get().piles.wood).toBe(10);

    const stepped = store.apply(pack, { op: "scenario.step" });
    expect(stepped.ok).toBe(true);
    expect(store.get().history).toHaveLength(1);
    expect(store.get().history[0]?.clock).toBe(1);
    expect(store.get().history[0]?.piles.wood).toBe(10);
  });

  it("honors durationOverride on enqueue and preserves it when looping", () => {
    const pack = structuredClone(sample);
    const store = new ScenarioStore(createScenario("run", "Run"));
    store.apply(pack, {
      op: "scenario.spawnSite",
      type: "wheat-field",
      id: "field-a",
    });
    store.apply(pack, {
      op: "scenario.setSiteLoop",
      id: "field-a",
      loop: true,
    });
    expect(
      store.apply(pack, {
        op: "scenario.enqueue",
        processId: "idle",
        siteInstanceId: "field-a",
        durationOverride: 3,
      }).ok,
    ).toBe(true);
    expect(store.get().jobs).toHaveLength(1);
    expect(store.get().jobs[0]?.remaining).toBe(3);
    expect(store.get().jobs[0]?.durationOverride).toBe(3);

    store.apply(pack, { op: "scenario.play", steps: 3 });
    expect(store.get().jobs).toHaveLength(1);
    expect(store.get().jobs[0]?.processId).toBe("idle");
    expect(store.get().jobs[0]?.remaining).toBe(3);
    expect(store.get().jobs[0]?.durationOverride).toBe(3);
  });

  it("runs the same process on multiple allowed site types; idle fits any", () => {
    const pack = structuredClone(sample);
    const millFlour = pack.processes.find((p) => p.id === "mill-flour");
    expect(millFlour).toBeTruthy();
    millFlour!.sites = ["grain-mill", "bakehouse"];
    const store = new ScenarioStore(createScenario("run", "Run"));
    store.apply(pack, { op: "scenario.setPile", stock: "wheat-grain", amount: 20 });
    store.apply(pack, {
      op: "scenario.spawnSite",
      type: "grain-mill",
      id: "mill-a",
    });
    store.apply(pack, {
      op: "scenario.spawnSite",
      type: "bakehouse",
      id: "bake-a",
    });
    store.apply(pack, {
      op: "scenario.spawnSite",
      type: "woodlot",
      id: "lot-a",
    });
    expect(
      store.apply(pack, {
        op: "scenario.enqueue",
        processId: "mill-flour",
        siteInstanceId: "mill-a",
      }).ok,
    ).toBe(true);
    expect(
      store.apply(pack, {
        op: "scenario.enqueue",
        processId: "mill-flour",
        siteInstanceId: "bake-a",
      }).ok,
    ).toBe(true);
    expect(
      store.apply(pack, {
        op: "scenario.enqueue",
        processId: "mill-flour",
        siteInstanceId: "lot-a",
      }).ok,
    ).toBe(false);
    expect(
      store.apply(pack, {
        op: "scenario.enqueue",
        processId: "idle",
        siteInstanceId: "lot-a",
        durationOverride: 2,
      }).ok,
    ).toBe(true);
    expect(store.get().jobs.find((j) => j.siteInstanceId === "lot-a")?.processId).toBe(
      "idle",
    );
  });

  it("keeps instant loop jobs on the queue across pump rest", () => {
    const pack = structuredClone(sample);
    const store = new ScenarioStore(createScenario("run", "Run"));
    store.apply(pack, {
      op: "scenario.spawnSite",
      type: "wheat-field",
      id: "field-a",
    });
    store.apply(pack, {
      op: "scenario.setSiteLoop",
      id: "field-a",
      loop: true,
    });
    expect(
      store.apply(pack, {
        op: "scenario.enqueue",
        processId: "harvest-wheat",
        siteInstanceId: "field-a",
      }).ok,
    ).toBe(true);
    // Instant harvest finishes in the enqueue pump and rests the site.
    expect(store.get().sites.find((s) => s.id === "field-a")?.state.phase).toBe(
      "stubble",
    );
    expect(store.get().queue.map((q) => q.processId)).toEqual(["harvest-wheat"]);
    expect(store.get().piles["wheat-grain"]).toBeCloseTo(6.4);

    // Next step can try harvest again; it stays queued while phase blocks it.
    store.apply(pack, { op: "scenario.step" });
    expect(store.get().queue.map((q) => q.processId)).toEqual(["harvest-wheat"]);
  });

  it("loops by re-appending each finished job to the site queue", () => {
    const pack = structuredClone(sample);
    const store = new ScenarioStore(createScenario("run", "Run"));
    store.apply(pack, { op: "scenario.setPile", stock: "wood", amount: 100 });
    store.apply(pack, {
      op: "scenario.spawnSite",
      type: "charcoal-earth-clamp",
      id: "clamp-1",
    });
    expect(
      store.apply(pack, {
        op: "scenario.setSiteLoop",
        id: "clamp-1",
        loop: true,
      }).ok,
    ).toBe(true);
    expect(
      store.apply(pack, {
        op: "scenario.enqueue",
        processId: "charcoal-earth-clamp",
        siteInstanceId: "clamp-1",
      }).ok,
    ).toBe(true);
    expect(store.get().jobs).toHaveLength(1);
    expect(store.get().queue).toHaveLength(0);

    store.apply(pack, { op: "scenario.play", steps: 48 });
    expect(store.get().piles.charcoal).toBe(3);
    // Finished job was re-queued and started again.
    expect(store.get().jobs).toHaveLength(1);
    expect(store.get().jobs[0]?.processId).toBe("charcoal-earth-clamp");
    expect(store.get().piles.wood).toBe(80);
  });

  it("queues multiple processes on a busy site in order", () => {
    const pack = structuredClone(sample);
    const store = new ScenarioStore(createScenario("run", "Run"));
    store.apply(pack, { op: "scenario.setPile", stock: "wood", amount: 50 });
    store.apply(pack, {
      op: "scenario.spawnSite",
      type: "charcoal-earth-clamp",
      id: "clamp-1",
    });
    expect(
      store.apply(pack, {
        op: "scenario.enqueue",
        processId: "charcoal-earth-clamp",
        siteInstanceId: "clamp-1",
      }).ok,
    ).toBe(true);
    expect(store.get().jobs).toHaveLength(1);
    expect(store.get().queue).toHaveLength(0);
    expect(store.get().piles.wood).toBe(40);

    expect(
      store.apply(pack, {
        op: "scenario.enqueue",
        processId: "charcoal-earth-clamp",
        siteInstanceId: "clamp-1",
      }).ok,
    ).toBe(true);
    expect(
      store.apply(pack, {
        op: "scenario.enqueue",
        processId: "charcoal-earth-clamp",
        siteInstanceId: "clamp-1",
      }).ok,
    ).toBe(true);
    expect(store.get().jobs).toHaveLength(1);
    expect(store.get().queue).toHaveLength(2);
    expect(store.get().piles.wood).toBe(40);

    store.apply(pack, { op: "scenario.play", steps: 48 });
    expect(store.get().jobs).toHaveLength(1);
    expect(store.get().queue).toHaveLength(1);
    expect(store.get().piles.wood).toBe(30);
    expect(store.get().piles.charcoal).toBe(3);

    store.apply(pack, { op: "scenario.play", steps: 48 });
    expect(store.get().jobs).toHaveLength(1);
    expect(store.get().queue).toHaveLength(0);
    expect(store.get().piles.wood).toBe(20);
    expect(store.get().piles.charcoal).toBe(6);
  });

  it("reset restores baseline piles and site states", () => {
    const pack = structuredClone(sample);
    const store = new ScenarioStore(createScenario("run", "Run"));
    store.apply(pack, { op: "scenario.setPile", stock: "wood", amount: 10 });
    store.apply(pack, {
      op: "scenario.spawnSite",
      type: "charcoal-earth-clamp",
      id: "clamp-1",
    });
    store.apply(pack, {
      op: "scenario.start",
      processId: "charcoal-earth-clamp",
      siteInstanceId: "clamp-1",
    });
    store.apply(pack, { op: "scenario.play", steps: 48 });
    expect(store.get().piles.charcoal).toBe(3);

    const reset = store.apply(pack, { op: "scenario.reset" });
    expect(reset.ok).toBe(true);
    expect(store.get().clock).toBe(0);
    expect(store.get().piles.wood).toBe(10);
    expect(store.get().piles.charcoal ?? 0).toBe(0);
    expect(store.get().jobs).toHaveLength(0);
    expect(store.get().sites[0]?.state.condition).toBe(100);
  });
});
