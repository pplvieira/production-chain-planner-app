/**
 * Validates import conflict analysis against the Bulk tests folder.
 * Run: npx tsx scripts/validate-bulk-import.ts
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { AppState } from "../src/domain/schemas";
import {
  analyzeImportConflicts,
  applyImportResolution,
  DEFAULT_IMPORT_RESOLUTION,
} from "../src/features/import-export/importConflict";
import { detectDataType } from "../src/features/import-export/detectDataType";
import { parseImportPayload } from "../src/features/import-export/singleFileImport";

const BULK_DIR = "C:/Users/Pedro/Downloads/Bulk tests";

function overlappingState(): AppState {
  return {
    version: 1,
    items: [
      {
        id: "untitled",
        name: "Untitled",
        idLinkedToName: true,
        ticker: "I00",
        description: "",
        category: "",
        volume: 0,
        weight: 0,
        durable: false,
        spoilDays: 0,
        liquid: false,
        customFields: {},
      },
    ],
    customFieldDefs: [],
    buildings: [
      {
        id: "bolacha",
        name: "Bolacha Original",
        idLinkedToName: true,
        ticker: "BOL",
        description: "",
        category: "",
        buildingCost: [{ itemId: "", amount: 1 }],
        constructionLabor: [],
        recipesEnabled: [],
        craftingSpeed: 1,
        workerLimit: 0,
        storageWeight: 0,
        storageVolume: 0,
      },
    ],
    recipes: [],
    workers: [],
    entities: [],
    entityComponentDefs: [],
    advancedRecipes: [],
    categories: {
      items: ["Cookies"],
      labor: ["Basic"],
      buildings: [],
      recipes: [],
      entities: [],
    },
  } as AppState;
}

const files = readdirSync(BULK_DIR)
  .filter((f) => f.endsWith(".json"))
  .sort();

console.log(`Found ${files.length} JSON files in Bulk tests`);

const state = overlappingState();
let ready = 0;

for (const filename of files) {
  const raw = JSON.parse(readFileSync(join(BULK_DIR, filename), "utf8"));
  const dataType = detectDataType(raw, filename);
  if (!dataType) {
    console.log(`○ ${filename} — skipped (unrecognized)`);
    continue;
  }
  const parsed = parseImportPayload(dataType, raw);
  if (!parsed.ok) {
    console.log(`✗ ${filename} — parse failed: ${parsed.message}`);
    continue;
  }
  ready++;
  const conflict = analyzeImportConflicts(dataType, state, parsed.payload);
  console.log(
    `✓ ${filename} — overlap ${conflict.overlapCount}, new ${conflict.newCount}, in app ${conflict.existingCount}`,
  );
}

console.log(`\nImportable: ${ready}/${files.length}`);

// Spot-check merge policies on buildings
const buildingsRaw = JSON.parse(
  readFileSync(join(BULK_DIR, "buildings.json"), "utf8"),
);
const buildingsParsed = parseImportPayload("buildings", buildingsRaw);
if (buildingsParsed.ok) {
  const keepExisting = applyImportResolution(
    "buildings",
    state,
    buildingsParsed.payload,
    { mode: "merge", duplicatePolicy: "keepExisting" },
  );
  const keepIncoming = applyImportResolution(
    "buildings",
    state,
    buildingsParsed.payload,
    DEFAULT_IMPORT_RESOLUTION,
  );
  const replace = applyImportResolution(
    "buildings",
    state,
    buildingsParsed.payload,
    { mode: "replace", duplicatePolicy: "keepIncoming" },
  );

  const existingBolacha = keepExisting.patch.kind === "buildings"
    ? keepExisting.patch.buildings.find((b) => b.id === "bolacha")?.name
    : undefined;
  const incomingBolacha = keepIncoming.patch.kind === "buildings"
    ? keepIncoming.patch.buildings.find((b) => b.id === "bolacha")?.name
    : undefined;

  console.log("\nBuildings policy checks:");
  console.log(`  keepExisting bolacha name: ${existingBolacha} (expect Bolacha Original)`);
  console.log(`  keepIncoming bolacha name: ${incomingBolacha} (expect Bolacha)`);
  console.log(
    `  replace count: ${replace.stats.finalCount} (expect 2), removed: ${replace.stats.removed}`,
  );
}
