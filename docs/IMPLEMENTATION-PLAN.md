# Production chain planner web app

## Overview
- Simple, streamlined and very user friendly web app to upload, create/edit, visualize, manage and export production chains for video games i am developing.
- The main idea is to streamline the development process and ideation of my project.
- Is mostly a game dev tool, but can be used for visualization or for players
- Allows to add some game-level rules and settings. Add, visualize and modify ITEMS and RECIPES intuitivelly
- Allows to upload (drag and drop) and download lists of items and lists of recipes in a proper json format
- All edits are saved to LocalStorage and downloaded on demand in the json format.
- The basic premiss is that items are transformed into other items using certain recipes, that are executed at specific buildings

## Features
- 7 main horizontal tabs: categories, items, buildings, recipes, entities, advanced recipes, and visualization

- The top tab, for categories, should have 
  - 5 columns to create categories for items, workers, buildings, recipes, and entities
  - Scroll lists below each with delete per entry
  - A section for entity component definitions (numerical with min/max/default, or boolean with default) with JSON import/export
  - A category is just a String saved and chosen when defining entities, items, buildings, and recipes

- The second tab, on Items, should be split in 2 vertically:
  - On the left, there should be a scroll list of all the items already added. It should naturally start as an empty list. There should be a button on top of the list with "+" to add another item. Make the item cards from the list take up few vertical space on the Clicking on one item from the list enables editing it, and makes it highlighted in the list.
  - On the right, there should be the edit fields for the current Item being edited. The user inputs the fields in the correct spaces, and there should be a button at the bottom to save the changes and another to delete the item from the list entirely.
  - The basic fields for Item are "name", "ticker" (3 letter code), "description", "category" (dropdown from the list of item categories), "volume" (in liters or dm^3), "weight" (in kg), "durable" (boolean), "how long to go bad" (in days), "liquid" (boolean). The user can manually add more fields with the press of a button, and these fields appear for all items from now on. If an item was created before a custom field is added, leave it blank when the item is loaded. When creating a new field, the user should specify if it is a String, float, int or boolean.

- The third tab, on buildings, should be split in 2 vertically like the Items one. With the left being a list of buildings and the right being the edit fields
- The basic fields for Building are "name", "ticker" (3 letter code), "description", "category" (dropdown from the list of building categories), "building_cost" (list of pairs of Item (from a dropdown) and amount (int)), "recipes_enabled" (dropdown multiselect field from the list of recipe categories), "crafting_speed" (float), "workforce" (list of "worker_category" and "amount" in int), "storage_weight", "storage_volume" (internal storages, floats).

- Likewise, the fourth tab, on recipes, should be split like the other 2 tabs.
- Recipes have a certain number of inputs and outputs (ingredients and outputs). These are Items. When editing, the default should be 1 ingredient and 1 output, with a button to add more of each. For each ingredient in the recipe ("ingredient_list") there is a dropdown select "item" field and an "ammount" (int). The output ("output_list") is simillar, but each entry has a "item", "amount" and "probability" fields. There is also a "duration" tag (in seconds). Recipes also have "name", "description" and "category" (from recipe categories).

- The fifth tab, entities, models crops in fields or animals in pens. Master-detail layout with JSON import/export. Fields: name, description, category (entity categories), weight, volume, and per-entity component values. Component schemas are defined globally (categories tab or entity tab) as numerical (default, min, max) or boolean (default).

- The sixth tab, advanced recipes, extends normal recipes for building/entity manipulation. Fields: name, description, category; `targetFilter` (`requireEntity`, `conditions` with component/operator/value, `maxTargets`); `fixedCosts`, `fixedDuration`, `perTargetCosts`, `perTargetDuration`; `fixedYields`, `perTargetYields` (item + amount + probability); `perTargetMutations` (component, action add/subtract/set, value). Conditions and mutations use entity component keys; operators differ for numerical vs boolean components.

- The last tab, for visualizing complex chains, is split in two: item panel (left) and building panel (right). Each has a searchable selector and read-only info. Items show recipes that produce/use the item; buildings show runnable recipes (matched by recipe category). Recipe lines use monospace format `10xFLO+1xWAT@BAK->2xBRE (36000s)` with clickable tickers.

- [DOWNLOAD TO JSON] Categories, items, buildings, recipes, entities, and advanced recipes tabs each support JSON download. Category downloads produce one file per category type plus entity-components.json.

- [LOAD FROM JSON] Similarly, each tab should have an option to load from a presaved JSON. This opens a classic file selector window or just by dragging and dropping a file into the "Load ___" button area. 
- Upon uploading a file, you should prompt the user if they way to overwrite the already saved information. If they agree, the data from the json is written to LocalStorage, and displayed in the appropriate lists. Load one file at a time. If there are custom fields in any of the uploaded lists, find them add them as well, and populate the "Edit Item" fields accordingly.

- The dropdown lists i mention throughout should be searchable. I.e., if the user types some letters at the top, the dropdown list narrows down to the elements that fit the requirement seamlessly.

- Workers are managed on a dedicated **Workers** tab (name, labor proficiencies, daily upkeep, working/sleeping hours, walking speed, cargo hold); labor categories remain category strings used across buildings and recipes

- **Bulk JSON I/O** — header buttons export/import all 12 JSON files at once (folder picker or ZIP fallback)

- **JSON format versioning** — exports include `dataType` and `formatVersion`; imports detect the source version, apply defaults, and report legacy field upgrades in toasts

## Requirements
- Lightweight
- Runs on any modern browser natively on the browser
- User friendly
- Mobile vertical layout ready as well (should also work in a phone, with the tabs splitting vertically and adding scrolls, instead of horizontally. the screen should not be too cluttered. prioritize having less information on the screen at each time in vertical mobile mode, and instead resort to sub-menus and scrolling.)
- **Backwards compatibility with the JSONs** — imports must accept older export formats (bare arrays, untyped wrappers, snake_case fields, legacy worker `amount` labor fields, UUID ids) and fill in schema defaults without data loss

## Data Handling

### Storage model
Single LocalStorage key (`pcp-app-state-v1`) holding the full app state blob:

```json
{
  "version": 1,
  "categories": {
    "items": ["Raw", "Processed"],
    "workers": ["General"],
    "buildings": ["Production"],
    "recipes": ["Smelting"],
    "entities": ["Crop", "Livestock"]
  },
  "customFieldDefs": [{ "key": "rarity", "type": "string" }],
  "entityComponentDefs": [{ "key": "hp", "type": "numerical", "defaultValue": 100, "min": 0, "max": 100 }],
  "items": [],
  "buildings": [],
  "recipes": [],
  "entities": [],
  "advancedRecipes": []
}
```

### Entity schemas

**Item**: `id`, `name`, `ticker` (3 chars, unique), `description`, `category`, `volume`, `weight`, `durable`, `spoilDays`, `liquid`, `customFields`

**Building**: `id`, `name`, `ticker` (3 chars, unique), `description`, `category`, `buildingCost[]`, `recipesEnabled[]`, `craftingSpeed`, `workforce[]`, `storageWeight`, `storageVolume`

**Recipe**: `id`, `name`, `description`, `category`, `duration`, `ingredients[]`, `outputs[]` (outputs include `probability`)

**Entity**: `id`, `name`, `description`, `category`, `volume`, `weight`, `componentValues` (record keyed by component def)

**EntityComponentDef**: `key`, `type` (`numerical` | `boolean`); numerical adds `defaultValue`, `min`, `max`; boolean adds `defaultValue`

**AdvancedRecipe**: base fields plus `targetFilter`, `fixedCosts`, `fixedDuration`, `perTargetCosts`, `perTargetDuration`, `fixedYields`, `perTargetYields`, `perTargetMutations`

### Persistence behavior
- Auto-save: debounced (~300ms) to LocalStorage; imports flush immediately
- Import: lenient parse (wrapped or bare array) → confirm overwrite with parse preview → normalize → save → verbose success toast (format version, defaults filled, legacy upgrades)
- Load: auto-migrates older LocalStorage when schema fields are missing
- **Backwards compatibility**: JSON files without `dataType`/`formatVersion` remain supported; missing fields receive schema defaults; legacy snake_case and worker `amount` fields are upgraded on import

### JSON format versions (per-file)

| Version | Description |
|---------|-------------|
| **v0** | Bare arrays or wrapped objects without `dataType`. UUID entity IDs, snake_case fields (`construction_labor`, `labor_requirements`), worker labor `amount` instead of `proficiency`. |
| **v1** | Wrapped exports with `dataType` but no `formatVersion`. Missing `idLinkedToName` and worker scalar fields filled on import. |
| **v2** | Current exports: `dataType` + `formatVersion: 2`, kebab-case IDs, worker proficiency, bulk I/O metadata. |

### JSON export examples

**item-categories.json**: `["Raw", "Processed", "Tools"]`

**items.json**:
```json
{
  "customFieldDefs": [{ "key": "rarity", "type": "string" }],
  "items": [{ "id": "...", "name": "Iron Ore", "ticker": "IRO" }]
}
```

**entities.json**:
```json
{
  "entityComponentDefs": [{ "key": "hp", "type": "numerical", "defaultValue": 100, "min": 0, "max": 100 }],
  "entities": [{ "id": "...", "name": "Wheat", "category": "Crop", "componentValues": { "hp": 80 } }]
}
```

**advanced-recipes.json**:
```json
{
  "advancedRecipes": [{
    "id": "...",
    "name": "Shear sheep",
    "targetFilter": { "requireEntity": "...", "conditions": [], "maxTargets": 5 },
    "fixedCosts": [],
    "fixedDuration": 0,
    "perTargetCosts": [{ "itemId": "...", "amount": 1 }],
    "perTargetDuration": 30,
    "fixedYields": [],
    "perTargetYields": [{ "itemId": "...", "amount": 2, "probability": 1 }],
    "perTargetMutations": [{ "component": "shear-ready", "action": "set", "value": false }]
  }]
}
```

## Design guide
- **Theme**: dark default (reduces eye strain); optional light toggle later
- **Palette**: neutral zinc/slate base + amber accent for primary actions
- **Density**: compact list rows (~40px), generous padding in editor panel
- **Typography**: Inter via `@fontsource/inter`
- **Feedback**: toast on save/delete/import; inline field errors from Zod validation

## Tech stack
| Layer | Choice |
|-------|--------|
| Build | Vite |
| UI | React 18 + TypeScript |
| Routing | React Router |
| Styling | Tailwind CSS v4 |
| Components | shadcn/ui (Radix primitives) |
| Forms | react-hook-form + Zod |
| State | Zustand |
| Persistence | LocalStorage via StorageAdapter interface |
| Icons | lucide-react |
| Deploy | Vercel static site (`dist/`) |

**No backend in v1** — client-only SPA. Storage adapter interface allows future cloud sync without rewrite.

## Project architecture overview

```
src/
├── app/              App shell, router, TabLayout
├── components/ui/    shadcn primitives
├── components/shared/  MasterDetailLayout, EntityList, SearchableSelect, ImportExportBar
├── domain/           types, Zod schemas, defaults
├── features/         categories, items, buildings, recipes, entities, advanced-recipes, import-export
├── storage/          StorageAdapter + LocalStorageAdapter
├── store/            Zustand app store
└── lib/              utils (id gen, download blob, parse file)
```

**Reusable patterns**: MasterDetailLayout, EntityList, SearchableSelect, ImportExportBar, ConfirmOverwriteDialog

**Mobile**: horizontal tabs on desktop; vertical tab nav on mobile; master-detail stacks vertically

## Phased implementation

| Phase | Scope |
|-------|-------|
| 0 | Scaffold, app shell, store, LocalStorage |
| 1 | Categories tab + import/export |
| 2 | Items tab + custom fields |
| 3 | Buildings tab |
| 4 | Recipes tab |
| 5 | Polish (mobile, empty states, README) |
| 6 | Visualization tab — item/building panels, recipe lines |
| 7 | Entities tab — component defs, entity CRUD, JSON I/O |
| 8 | Advanced recipes tab — target filters, costs/yields/mutations |

## Upcoming features
- drag and change order of the lists
- enable and disable stuff from the lists
- filter through the lists for one specific item
