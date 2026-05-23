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
- 5 main horizontal tabs. One small for creating categories, One for items, one for buildings, one for recipes, and one for visualizing more complex chains of recipes

- The top tab, for categories, should have 
  - 4 buttons, to create a new category of items, workers, buildings and recipes
  - 4 scroll lists, below each button, with the categories of items, workers buildings and recipes already added, with the possibility of manually deleting each
  - A category (either of Items, Workers, Buildings or Recipes) is just a String, that is just saved and can be chosen when later defining items and recipes

- The second tab, on Items, should be split in 2 vertically:
  - On the left, there should be a scroll list of all the items already added. It should naturally start as an empty list. There should be a button on top of the list with "+" to add another item. Make the item cards from the list take up few vertical space on the Clicking on one item from the list enables editing it, and makes it highlighted in the list.
  - On the right, there should be the edit fields for the current Item being edited. The user inputs the fields in the correct spaces, and there should be a button at the bottom to save the changes and another to delete the item from the list entirely.
  - The basic fields for Item are "name", "ticker" (3 letter code), "description", "category" (dropdown from the list of item categories), "volume" (in liters or dm^3), "weight" (in kg), "durable" (boolean), "how long to go bad" (in days), "liquid" (boolean). The user can manually add more fields with the press of a button, and these fields appear for all items from now on. If an item was created before a custom field is added, leave it blank when the item is loaded. When creating a new field, the user should specify if it is a String, float, int or boolean.

- The third tab, on buildings, should be split in 2 vertically like the Items one. With the left being a list of buildings and the right being the edit fields
- The basic fields for Building are "name", "ticker" (3 letter code), "description", "category" (dropdown from the list of building categories), "building_cost" (list of pairs of Item (from a dropdown) and amount (int)), "recipes_enabled" (dropdown multiselect field from the list of recipe categories), "crafting_speed" (float), "workforce" (list of "worker_category" and "amount" in int), "storage_weight", "storage_volume" (internal storages, floats).

- Likewise, the fourth tab, on recipes, should be split like the other 2 tabs.
- Recipes have a certain number of inputs and outputs (ingredients and outputs). These are Items. When editing, the default should be 1 ingredient and 1 output, with a button to add more of each. For each ingredient in the recipe ("ingredient_list") there is a dropdown select "item" field and an "ammount" (int). The output ("output_list") is simillar, but each entry has a "item", "amount" and "probability" fields. There is also a "duration" tag (in seconds). Recipes also have "name", "description" and "category" (from recipe categories).

- The last tab, for visualizing complex chains, is split in two: item panel (left) and building panel (right). Each has a searchable selector and read-only info. Items show recipes that produce/use the item; buildings show runnable recipes (matched by recipe category). Recipe lines use monospace format `10xFLO+1xWAT@BAK->2xBRE (36000s)` with clickable tickers.

- [DOWNLOAD TO JSON] In each of the 4 tabs (the categories tab, the Items, Buildings and Recipes tabs) should be an option to download each of that tabs' contents into a JSON file. On click, open the traditional download popup to download a file from the web. When downloading the categories, each (Item, Worker, Recipe and Building) generate their own json file. The saved Items get bundled into a list in json format, and downloaded into a single file. Same for Buildings and Recipes.

- [LOAD FROM JSON] Similarly, each tab should have an option to load from a presaved JSON. This opens a classic file selector window or just by dragging and dropping a file into the "Load ___" button area. 
- Upon uploading a file, you should prompt the user if they way to overwrite the already saved information. If they agree, the data from the json is written to LocalStorage, and displayed in the appropriate lists. Load one file at a time. If there are custom fields in any of the uploaded lists, find them add them as well, and populate the "Edit Item" fields accordingly.

- The dropdown lists i mention throughout should be searchable. I.e., if the user types some letters at the top, the dropdown list narrows down to the elements that fit the requirement seamlessly.

- Workers are **category strings only** (no separate Worker entity tab); used in building workforce definitions.

## Requirements
- Lightweight
- Runs on any modern browser natively on the browser
- User friendly
- Mobile vertical layout ready as well (should also work in a phone, with the tabs splitting vertically and adding scrolls, instead of horizontally. the screen should not be too cluttered. prioritize having less information on the screen at each time in vertical mobile mode, and instead resort to sub-menus and scrolling.)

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
    "recipes": ["Smelting"]
  },
  "customFieldDefs": [{ "key": "rarity", "type": "string" }],
  "items": [],
  "buildings": [],
  "recipes": []
}
```

### Entity schemas

**Item**: `id`, `name`, `ticker` (3 chars, unique), `description`, `category`, `volume`, `weight`, `durable`, `spoilDays`, `liquid`, `customFields`

**Building**: `id`, `name`, `ticker` (3 chars, unique), `description`, `category`, `buildingCost[]`, `recipesEnabled[]`, `craftingSpeed`, `workforce[]`, `storageWeight`, `storageVolume`

**Recipe**: `id`, `name`, `description`, `category`, `duration`, `ingredients[]`, `outputs[]` (outputs include `probability`)

### Persistence behavior
- Auto-save: debounced (~300ms) to LocalStorage; imports flush immediately
- Import: lenient parse (wrapped or bare array) → confirm overwrite → normalize → save → success/error banner
- Load: auto-migrates older LocalStorage when schema fields are missing

### JSON export examples

**item-categories.json**: `["Raw", "Processed", "Tools"]`

**items.json**:
```json
{
  "customFieldDefs": [{ "key": "rarity", "type": "string" }],
  "items": [{ "id": "...", "name": "Iron Ore", "ticker": "IRO" }]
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
├── features/         categories, items, buildings, recipes, import-export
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

## Upcoming features
- drag and change order of the lists
- enable and disable stuff from the lists
- filter through the lists for one specific item
