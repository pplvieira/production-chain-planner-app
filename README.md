# Production Chain Planner

A lightweight browser-based tool to create, edit, and export production chains for game development.

## Features

- **Categories** — item, worker, building, recipe, and entity category labels; entity component schemas
- **Items** — CRUD with custom fields, 3-letter ticker, JSON import/export
- **Buildings** — ticker, description, costs, workforce, recipe categories, storage
- **Recipes** — description, ingredients, outputs with probability, duration
- **Entities** — crops/animals with category, weight, volume, and typed components (numerical or boolean)
- **Advanced recipes** — entity-targeting recipes with fixed/per-target costs, yields, durations, and mutations
- **Visualization** — searchable item/building panels with aligned recipe lines and clickable tickers

All data persists in browser LocalStorage and can be exported/imported as JSON.

## Tech stack

Vite + React + TypeScript, Tailwind CSS, Zustand, Zod. Deploy as static SPA on Vercel.

## Development

```bash
npm install
npm run dev
```

## JSON import

Import accepts wrapped objects (`{ items: [...] }`) or bare arrays (`[...]`). Missing fields are normalized on load. Success/error banners appear after import. Existing LocalStorage is auto-migrated when schemas change.

## JSON formats

**items.json** — `{ "customFieldDefs": [], "items": [{ "ticker": "IRO", ... }] }`

**buildings.json** — `{ "buildings": [{ "ticker": "BAK", "description": "...", ... }] }`

**recipes.json** — `{ "recipes": [{ "description": "...", ... }] }`

**entities.json** — `{ "entityComponentDefs": [...], "entities": [{ "name": "...", ... }] }`

**advanced-recipes.json** — `{ "advancedRecipes": [{ "targetFilter": { ... }, ... }] }`

**entity-components.json** — `{ "entityComponentDefs": [{ "key": "hp", "type": "numerical", ... }] }`

## Visualization recipe format

```
10xFLO+1xWAT@BAK->2xBRE (36000s)
1xFLO+0.1xWAT/t@BAK->3xWOL/t (60s + 30s/t)
```

`/t` marks per-target costs, yields, or duration (advanced recipes). Item/building tickers are clickable and switch the opposite panel.

## Deploy to Vercel

- Build: `npm run build`
- Output: `dist`
