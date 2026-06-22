# Production Chain Planner

A lightweight browser-based tool to create, edit, and export production chains for game development.

## Features

- **Categories** — item, labor, building, recipe, and entity category labels; entity component schemas
- **Items** — CRUD with custom fields, 3-letter ticker, JSON import/export
- **Buildings** — ticker, description, construction costs (items + labor), recipe categories, storage
- **Recipes** — description, ingredients, outputs with probability, duration, labor requirements
- **Workers** — name, description, working/sleeping hours, walking speed, cargo hold, labor proficiencies, daily upkeep; JSON import/export
- **Entities** — crops/animals with category, weight, volume, and typed components (numerical or boolean)
- **Advanced recipes** — entity-targeting recipes with fixed/per-target costs, yields, durations, and mutations
- **Visualization** — searchable item/building panels with aligned recipe lines and clickable tickers
- **Bulk JSON I/O** — export or import all data types at once from the header bar

All data persists in browser LocalStorage and can be exported/imported as JSON.

## Tech stack

Vite + React + TypeScript, Tailwind CSS, Zustand, Zod. Deploy as static SPA on Vercel.

## Development

```bash
npm install
npm run dev
```

## JSON import

Import accepts wrapped objects (`{ items: [...] }`) or bare arrays (`[...]`). Each exported file includes `"dataType"` and `"formatVersion": 2` (legacy files without these fields remain supported). Missing fields are normalized on load with defaults filled automatically. Entity IDs default to kebab-case derived from the name (e.g. `Iron Ore` → `iron-ore`); uncheck **Link ID to name** in any editor to set a custom ID. IDs must be unique within each entity type. Renaming an item or entity updates references across recipes, buildings, workers, and advanced recipes.

After import (single file or bulk), an **import conflict review** dialog lists each file with counts (in app, in file, overlap, new). Per file you choose:

- **Merge** (default) — keep app records that do not appear in the file; add or update overlapping records.
- **Replace** — discard the current app slice for that data type and use only the file contents.

When merging, **On duplicates** controls which version wins for matching records (default **Keep incoming**):

| Data type | Duplicate match order |
|-----------|------------------------|
| Items, buildings | `id` → `ticker` (3-char) → `name` (trimmed, case-insensitive) |
| Recipes, workers, entities, advanced recipes | `id` → `name` |
| Category lists | exact trimmed string |
| Custom field / entity component defs | `key` (defs from items/entities imports always merge-by-key, add-only for new keys) |

A **verbose toast** after confirm summarizes parse details plus merge/replace stats (`+new`, `updated`, `removed`). Existing LocalStorage is auto-migrated when schemas change.

### Backwards compatibility

| Format | What it looks like |
|--------|-------------------|
| **v0** | Bare arrays or untyped wrappers; UUID ids; snake_case fields |
| **v1** | `{ "dataType": "items", ... }` without `formatVersion` |
| **v2** | `{ "dataType": "items", "formatVersion": 2, ... }` (current exports) |

All versions are parsed leniently; missing schema fields receive defaults so older JSON files populate the app correctly.

## Bulk JSON export / import

Use **Bulk download** and **Bulk upload** in the app header to read or write all JSON files in one folder.

- **Download:** On browsers that support the File System Access API (Chrome, Edge), you pick a folder and all 12 JSON files are written there. On other browsers — including **Brave**, which disables folder access by default — a single **`production-chain-data.zip`** is downloaded instead, containing every JSON file. To enable folder export in Brave, visit `brave://flags/#file-system-access-api` and set it to **Enabled**.
- **Upload:** reads every `.json` file in a selected folder, analyzes conflicts against the current app state, and opens one **import conflict review** dialog listing all files. Each file defaults to **Merge + Keep incoming** on duplicates. On confirm, files are applied **one at a time** in read order (same parsers and store path as per-tab Load JSON). A **result dialog** shows the per-file merge/replace summary when import finishes.

Import and export results appear as multi-line toast notifications in the top-right corner (longer dismiss time for verbose import summaries).

## JSON formats

All exports include `"dataType"` and `"formatVersion": 2`. Legacy files without these fields remain supported.

**item-categories.json** — `{ "dataType": "item-categories", "formatVersion": 2, "categories": ["Raw", "Processed"] }`

**items.json** — `{ "dataType": "items", "formatVersion": 2, "customFieldDefs": [], "items": [{ "ticker": "IRO", ... }] }`

**buildings.json** — `{ "dataType": "buildings", "formatVersion": 2, "buildings": [{ "ticker": "BAK", ... }] }`

**recipes.json** — `{ "dataType": "recipes", "formatVersion": 2, "recipes": [{ "laborRequirements": [], ... }] }`

**workers.json** — `{ "dataType": "workers", "formatVersion": 2, "workers": [{ "name": "...", "workingHours": 8, "sleepingHours": 8, "walkingSpeed": 5, "cargoHold": 30, "laborCategories": [{ "laborCategory": "General", "proficiency": 1 }], "dailyUpkeep": [] }] }`

Worker labor entries use `proficiency` (float, default 1): ~0.1 apprentice, 1 average, 2+ master. Legacy imports with `amount` in worker labor categories are converted automatically.

**entities.json** — `{ "dataType": "entities", "formatVersion": 2, "entityComponentDefs": [...], "entities": [{ "name": "...", ... }] }`

**advanced-recipes.json** — `{ "dataType": "advanced-recipes", "formatVersion": 2, "advancedRecipes": [{ "targetFilter": { ... }, "fixedLabor": [], "perTargetLabor": [], ... }] }`

**entity-components.json** — `{ "dataType": "entity-components", "formatVersion": 2, "entityComponentDefs": [{ "key": "hp", "type": "numerical", ... }] }`

Category files for labor, buildings, recipes, and entities follow the same `{ "dataType": "...-categories", "formatVersion": 2, "categories": [...] }` pattern.

## Visualization recipe format

```
10xFLO+1xWAT@BAK->2xBRE (36000s)
1xFLO+0.1xWAT/t@BAK->3xWOL/t (60s + 30s/t)
```

`/t` marks per-target costs, yields, or duration (advanced recipes). Item/building tickers are clickable and switch the opposite panel.

## Deploy to Vercel

- Build: `npm run build`
- Output: `dist`
