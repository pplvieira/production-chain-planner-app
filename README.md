# Production Chain Planner

Schema-first production-chain **game-design tool** (v2 in progress).

## Live

- **v1 (frozen):** https://production-chain-planner-app.vercel.app/ — tag/release [`legacy-v1`](https://github.com/pplvieira/production-chain-planner-app/releases/tag/legacy-v1), branch `legacy/v1`. Vercel project tracks `legacy/v1`; do not retarget.
- **v2 (beta):** https://production-chain-planner-v2.vercel.app/ — tag/release [`v2.0.0-beta`](https://github.com/pplvieira/production-chain-planner-app/releases/tag/v2.0.0-beta), branch `main`, Vercel project `production-chain-planner-v2`. Env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

All shipped builds: [Releases](https://github.com/pplvieira/production-chain-planner-app/releases).

## Stage (now)

**Scenarios + Run:** Board/Chain edit **types** (defaults). **Run** simulates independent site instances, piles, clock, jobs — without writing the type pack. Desktop left tool rail; mobile right-edge drawer.

v1 source is kept at [`apps/legacy-v1`](apps/legacy-v1); public v1 deploy stays on `legacy/v1`.

## Develop

```bash
pnpm install
pnpm web:dev
pnpm test:verbose
pnpm test:ui
pnpm demo
pnpm pcp -- dump --file samples/wood-grain.json
pnpm pcp -- process preview --file samples/wood-grain.json --id harvest-wheat
pnpm pcp -- --file samples/wood-grain.json scenario spawn --type wheat-field --id field-a
pnpm pcp -- --file samples/wood-grain.json scenario start --id harvest-wheat --site field-a
pnpm legacy:dev
```

**See progress yourself:**

1. `pnpm web:dev` — v2 PWA at http://localhost:5173 (or next free port). **Run** tab: spawn sites, Step / Play N, inspect instance state. **Host** tab: local vs hosted (`apps/web/.env.local`).
2. `pnpm web:build` then `pnpm web:preview` — installable build (Chrome → Add to Home Screen / Install).
3. `pnpm demo` — writes `artifacts/demo.md` (harvest yield, weeding next-state, pack dump).
4. `pnpm test:verbose` — schema, engine, CLI, web store/IndexedDB.
5. `pnpm test:ui` — Vitest UI; click a test to see assertions.
6. `pnpm legacy:dev` — frozen v1 UI only.

Requires [pnpm](https://pnpm.io) 9. Core packages:

- `packages/schema` — Stock / Site / Process, Scenario, Expr, field defs, `formatVersion: 3`
- `packages/engine` — the only mutation path (`stock.upsert`, `process.preview`, `scenario.*`, …). Formulas are a tiny language, not `eval()`.
- `apps/web` — Vite PWA. UI dispatches engine commands; IndexedDB is the local store; Supabase is opt-in hosted.
- `apps/cli` — `pcp` over the same commands.

## Model

- **Game Document (pack)** — types only. Site `state` is **default state** for new instances.
- **Scenario** — clock, piles, site instances, jobs, history. Processes mutate instances and piles in the scenario, never the pack.
- **Expr** — literals or formulas over `site.*`, `env.*`, `clock`, inputs, `min` / `max` / `clamp`, `random.random()`, `random.randint(a, b)` (b inclusive).

## Design

See [`docs/DESIGN.md`](docs/DESIGN.md). Moss / pond / kiln are reserved for Stocks / Sites / Processes; other actions use brass or ember.
