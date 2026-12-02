# Production Chain Planner — design guide

Mill / workshop tool for game economy designers. Visual language: charcoal pit, timber board, parchment, kiln heat — not SaaS cards or purple gradients.

## Subject

You author a **type pack** (stocks, sites, processes) and **run scenarios** (instances, piles, clock). The UI must make types vs instances obvious, and make the three entity kinds unmistakable by color.

## Palette

| Token | Hex | Role |
| --- | --- | --- |
| `pit` | `#1a1610` | App background |
| `board` | `#241c14` | Panels, rails |
| `parchment` | `#f0e4ce` | Primary text |
| `iron` | `#7a6e62` | Secondary text, borders soft |
| **`moss`** | `#5c8a62` | **Stocks only** |
| **`pond`** | `#4a7d8c` | **Sites only** |
| **`kiln`** | `#c9842a` | **Processes only** |
| `brass` | `#a67c52` | Primary actions **not** tied to an entity kind |
| `ember` | `#b5523a` | Destructive / blocking |

### Color rules (hard)

1. **Moss / pond / kiln are reserved.** Use them only for Stocks / Sites / Processes: kind tabs, Add buttons for that kind, list accents, editor tint, Chain node colors, output/input chips for that kind.
2. **Everything else uses brass, ember, ghost, or iron.** Examples: Step, Play, Reset, Host, Files, Compare, New run, Save name, merge/replace, focus rings.
3. **Never** paint a generic CTA kiln orange “because it looks primary.” That orange means process.
4. Editor / drawer backgrounds may use a **low-alpha wash** of the kind color (`moss/8`, `pond/8`, `kiln/8`) — never a solid kind fill for the whole chrome.

## Typography

- **UI / body:** Bricolage Grotesque (`font-sans`)
- **Display / clock / pack title:** Fraunces (`font-display`)
- Sentence case. No ALL-CAPS eyebrows. No accenting a single word in a headline with a different color.
- Line length for help copy ≤ ~52ch.

## Layout

- Desktop tools: left rail (~4.5rem). Mobile: right-edge handle → drawer.
- **Board** has two densities:
  - **Cards** — taller Itembase-like rows in a scroll column; editor beside (desktop).
  - **Table** — wide rows with more columns; click opens a **right sheet** (full screen on narrow viewports).
- Run hero: Fraunces clock `t = N` and live piles — not a stat strip of cards.

## Motion

- Prefer action-driven motion (drawer open/close). Respect `prefers-reduced-motion`.
- No staggered fade-in on every section.

## Copy

- Verbs match outcomes: Start → `Started …`, Step → `Stepped to N`, Reset run → `Reset run`.
- Empty states invite an action (“Spawn a wheat field…”).
- Errors say what failed and how to fix (“Select a site instance of the right type first”).

## Component map

| Control | Tone |
| --- | --- |
| Add stock / stock accents | `moss` |
| Add site / site accents | `pond` |
| Add process / process accents | `kiln` |
| Step, Play, Host, Files, Create scenario, Confirm merge | `brass` |
| Remove, disconnect, replace-destructive | `ember` |
| Secondary / cancel | `ghost` |

## Anti-patterns

- Purple/indigo SaaS gradients, cream+terracotta Anthropic-adjacent kits, hairline broadsheet columns as the whole app.
- Using kiln for “important” non-process buttons.
- Cards with multi-layer shadows and full-pill chips everywhere.
