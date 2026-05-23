# Production Chain Planner

A lightweight browser-based tool to create, edit, and export production chains for game development.

## Features

- **Categories** — item, worker, building, and recipe category labels
- **Items** — CRUD with custom fields, 3-letter ticker, JSON import/export
- **Buildings** — ticker, description, costs, workforce, recipe categories, storage
- **Recipes** — description, ingredients, outputs with probability, duration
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

## Visualization recipe format

```
10xFLO+1xWAT@BAK->2xBRE (36000s)
```

Item/building tickers in recipe lines are clickable and switch the opposite panel.

## Deploy to Vercel

- Build: `npm run build`
- Output: `dist`
