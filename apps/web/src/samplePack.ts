import {
  emptyScenario,
  parseDocument,
  type GameDocument,
  type Scenario,
  type WorkspaceBlob,
} from "@pcp/schema";
import raw from "../../../samples/wood-grain.json";

export function sampleDocument(): GameDocument {
  return parseDocument(raw);
}

/** Seeded first-run scenario with sites, piles, and a field schedule ready to loop. */
export function sampleScenario(): Scenario {
  const field = {
    id: "field-north",
    type: "wheat-field",
    name: "North field",
    state: {
      condition: 100,
      phase: "ripe",
      "pest-pressure": 1,
      "soil-wetness": 0,
    },
  };
  const woodlot = {
    id: "woodlot-a",
    type: "woodlot",
    name: "East woodlot",
    state: {
      condition: 100,
      phase: "standing",
      "timber-stock": 40,
    },
  };
  const clamp = {
    id: "clamp-1",
    type: "charcoal-earth-clamp",
    name: "Clamp 1",
    state: { condition: 100 },
  };
  const mill = {
    id: "mill-1",
    type: "grain-mill",
    name: "Village mill",
    state: { condition: 100 },
  };
  const bakehouse = {
    id: "bake-1",
    type: "bakehouse",
    name: "Bakehouse",
    state: { condition: 100 },
  };
  const brewery = {
    id: "brew-1",
    type: "brewery",
    name: "Brewery",
    state: { condition: 100 },
  };
  const cooperage = {
    id: "coop-1",
    type: "cooperage",
    name: "Cooperage",
    state: { condition: 100 },
  };

  const sites = [field, woodlot, clamp, mill, bakehouse, brewery, cooperage];
  const piles = {
    wood: 24,
    charcoal: 0,
    "wheat-grain": 8,
    flour: 0,
    bread: 0,
    "wheat-ale": 0,
    hops: 6,
    barrel: 2,
    straw: 0,
  };

  return emptyScenario({
    id: "demo-run",
    name: "Demo valley",
    piles,
    sites,
    loopingSites: ["field-north"],
    queue: [
      {
        id: "field-north-wait-1",
        processId: "harvest-wheat",
        siteInstanceId: "field-north",
      },
      {
        id: "field-north-wait-2",
        processId: "sow-wheat",
        siteInstanceId: "field-north",
      },
      {
        id: "field-north-wait-3",
        processId: "water-field",
        siteInstanceId: "field-north",
      },
      {
        id: "field-north-wait-4",
        processId: "weed-field",
        siteInstanceId: "field-north",
      },
      {
        id: "field-north-wait-5",
        processId: "ripen-wheat",
        siteInstanceId: "field-north",
      },
    ],
    baseline: {
      piles: { ...piles },
      sites: structuredClone(sites),
    },
  });
}

export function sampleWorkspace(): WorkspaceBlob {
  const pack = sampleDocument();
  const scenario = sampleScenario();
  return {
    dataType: "workspace-blob",
    formatVersion: 1,
    pack,
    scenarios: [scenario],
    activeScenarioId: scenario.id,
  };
}
