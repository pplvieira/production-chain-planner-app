import { z } from "zod";
import { kebabIdSchema } from "./ids.js";

/** Number literal or formula string. Same slot for yield, duration, wear. */
export const exprSchema = z.union([z.number(), z.string().min(1)]);
export type Expr = z.infer<typeof exprSchema>;

export const scalarSchema = z.union([z.number(), z.boolean(), z.string()]);
export type Scalar = z.infer<typeof scalarSchema>;

export const fieldTypeSchema = z.enum(["number", "boolean", "string"]);
export type FieldType = z.infer<typeof fieldTypeSchema>;

export const fieldAppliesToSchema = z.enum(["stock", "site", "process", "env"]);
export type FieldAppliesTo = z.infer<typeof fieldAppliesToSchema>;

export const fieldDefSchema = z.object({
  key: kebabIdSchema,
  appliesTo: fieldAppliesToSchema,
  type: fieldTypeSchema,
  default: scalarSchema.optional(),
});
export type FieldDef = z.infer<typeof fieldDefSchema>;

/** Tags are kind-scoped: stock / site / process catalogs stay independent. */
export const tagAppliesToSchema = z.enum(["stock", "site", "process"]);
export type TagAppliesTo = z.infer<typeof tagAppliesToSchema>;

export const tagSchema = z.object({
  id: kebabIdSchema,
  name: z.string().min(1),
  /** Which library kind this tag belongs to. Missing → stock (legacy packs). */
  appliesTo: tagAppliesToSchema.default("stock"),
  group: z.string().optional(),
});
export type Tag = z.infer<typeof tagSchema>;

export const stockSchema = z.object({
  id: kebabIdSchema,
  name: z.string().min(1),
  tags: z.array(kebabIdSchema).default([]),
  ticker: z.string().min(1).max(8).optional(),
  custom: z.record(z.string(), z.unknown()).default({}),
});
export type Stock = z.infer<typeof stockSchema>;

export const siteSchema = z.object({
  id: kebabIdSchema,
  name: z.string().min(1),
  tags: z.array(kebabIdSchema).default([]),
  phases: z.array(z.string()).default([]),
  state: z.record(z.string(), scalarSchema).default({}),
  custom: z.record(z.string(), z.unknown()).default({}),
});
export type Site = z.infer<typeof siteSchema>;

export const ioSchema = z.object({
  stock: kebabIdSchema,
  amount: exprSchema,
});
export type Io = z.infer<typeof ioSchema>;

export const conditionModeSchema = z.enum(["required", "modifier"]);
export type ConditionMode = z.infer<typeof conditionModeSchema>;

export const conditionSchema = z.object({
  expr: z.string().min(1),
  mode: conditionModeSchema.default("required"),
});
export type Condition = z.infer<typeof conditionSchema>;

export const effectOpSchema = z.enum(["set", "add"]);
export type EffectOp = z.infer<typeof effectOpSchema>;

export const effectSchema = z.object({
  path: kebabIdSchema,
  op: effectOpSchema,
  expr: exprSchema,
});
export type Effect = z.infer<typeof effectSchema>;

const processFieldsSchema = z.object({
  id: kebabIdSchema,
  name: z.string().min(1),
  tags: z.array(kebabIdSchema).default([]),
  /**
   * Site type ids this process may run on (N:M).
   * Empty + anySite=false → site-less (no instance).
   * Legacy packs used singular `site`; preprocess maps that into this list.
   */
  sites: z.array(kebabIdSchema).default([]),
  /** When true, may run on any spawned site instance (e.g. Idle). */
  anySite: z.boolean().default(false),
  requiredIn: z.array(ioSchema).default([]),
  optionalIn: z.array(ioSchema).default([]),
  outputs: z.array(ioSchema).default([]),
  duration: exprSchema.optional(),
  conditions: z.array(conditionSchema).default([]),
  effects: z.array(effectSchema).default([]),
  custom: z.record(z.string(), z.unknown()).default({}),
});

/** Accept legacy `{ site: "wheat-field" }` as `{ sites: ["wheat-field"] }`. */
export const processSchema = z.preprocess((raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const rec = { ...(raw as Record<string, unknown>) };
  if (!("sites" in rec) && "site" in rec) {
    const site = rec.site;
    delete rec.site;
    rec.sites =
      typeof site === "string" && site.length > 0 ? [site] : [];
  } else if ("site" in rec) {
    delete rec.site;
  }
  return rec;
}, processFieldsSchema);

export type Process = z.infer<typeof processFieldsSchema>;

/** True when the process occupies a site instance while running. */
export function processNeedsSite(process: Process): boolean {
  return process.anySite || process.sites.length > 0;
}

/** True when this process may be scheduled on a site instance of the given type. */
export function processFitsSiteType(
  process: Process,
  siteTypeId: string,
): boolean {
  if (process.anySite) return true;
  return process.sites.includes(siteTypeId);
}

export const FORMAT_VERSION = 3 as const;

export const gameDocumentSchema = z.object({
  dataType: z.literal("game-pack"),
  formatVersion: z.literal(FORMAT_VERSION),
  gameId: kebabIdSchema,
  name: z.string().min(1),
  env: z.record(z.string(), scalarSchema).default({}),
  constants: z.record(z.string(), z.number()).default({}),
  fieldDefs: z.array(fieldDefSchema).default([]),
  tags: z.array(tagSchema).default([]),
  stocks: z.array(stockSchema).default([]),
  sites: z.array(siteSchema).default([]),
  processes: z.array(processSchema).default([]),
});
export type GameDocument = z.infer<typeof gameDocumentSchema>;

export function emptyDocument(
  partial: Partial<GameDocument> = {},
): GameDocument {
  return gameDocumentSchema.parse({
    dataType: "game-pack",
    formatVersion: FORMAT_VERSION,
    gameId: partial.gameId ?? "local",
    name: partial.name ?? "Untitled pack",
    env: partial.env ?? {},
    constants: partial.constants ?? {},
    fieldDefs: partial.fieldDefs ?? [],
    tags: partial.tags ?? [],
    stocks: partial.stocks ?? [],
    sites: partial.sites ?? [],
    processes: partial.processes ?? [],
  });
}

export function parseDocument(data: unknown): GameDocument {
  return gameDocumentSchema.parse(data);
}
