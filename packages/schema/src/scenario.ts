import { z } from "zod";
import { kebabIdSchema } from "./ids.js";
import {
  emptyDocument,
  gameDocumentSchema,
  parseDocument,
  scalarSchema,
  type GameDocument,
} from "./document.js";

export const SCENARIO_HISTORY_CAP = 400;

export const siteInstanceSchema = z.object({
  id: kebabIdSchema,
  type: kebabIdSchema,
  name: z.string().min(1),
  state: z.record(z.string(), scalarSchema).default({}),
});
export type SiteInstance = z.infer<typeof siteInstanceSchema>;

export const scenarioJobSchema = z.object({
  id: kebabIdSchema,
  processId: kebabIdSchema,
  siteInstanceId: kebabIdSchema.optional(),
  remaining: z.number().nonnegative(),
  /** When set, this job used a run-time duration instead of the pack process duration. */
  durationOverride: z.number().int().nonnegative().optional(),
});
export type ScenarioJob = z.infer<typeof scenarioJobSchema>;

/** Waiting to start once the site is free. Inputs are not consumed until start. */
export const scenarioQueueItemSchema = z.object({
  id: kebabIdSchema,
  processId: kebabIdSchema,
  siteInstanceId: kebabIdSchema.optional(),
  /** When set, start the job with this duration instead of the pack process duration. */
  durationOverride: z.number().int().nonnegative().optional(),
});
export type ScenarioQueueItem = z.infer<typeof scenarioQueueItemSchema>;

export const scenarioHistoryPointSchema = z.object({
  clock: z.number().int().nonnegative(),
  piles: z.record(z.string(), z.number()),
});
export type ScenarioHistoryPoint = z.infer<typeof scenarioHistoryPointSchema>;

export const scenarioSchema = z.object({
  dataType: z.literal("scenario"),
  id: kebabIdSchema,
  name: z.string().min(1),
  clock: z.number().int().nonnegative().default(0),
  piles: z.record(z.string(), z.number()).default({}),
  sites: z.array(siteInstanceSchema).default([]),
  jobs: z.array(scenarioJobSchema).default([]),
  queue: z.array(scenarioQueueItemSchema).default([]),
  /** Site instance ids that re-append each finished job to the end of their queue. */
  loopingSites: z.array(kebabIdSchema).default([]),
  history: z.array(scenarioHistoryPointSchema).default([]),
  /** Snapshot used by scenario.reset — piles + site states at spawn / last explicit snapshot. */
  baseline: z
    .object({
      piles: z.record(z.string(), z.number()).default({}),
      sites: z.array(siteInstanceSchema).default([]),
    })
    .optional(),
});
export type Scenario = z.infer<typeof scenarioSchema>;

export const WORKSPACE_BLOB_VERSION = 1 as const;

export const workspaceBlobSchema = z.object({
  dataType: z.literal("workspace-blob"),
  formatVersion: z.literal(WORKSPACE_BLOB_VERSION),
  pack: gameDocumentSchema,
  scenarios: z.array(scenarioSchema).default([]),
  activeScenarioId: kebabIdSchema.nullable().default(null),
});
export type WorkspaceBlob = z.infer<typeof workspaceBlobSchema>;

export function emptyScenario(
  partial: Partial<Scenario> & { id: string; name: string },
): Scenario {
  return scenarioSchema.parse({
    dataType: "scenario",
    id: partial.id,
    name: partial.name,
    clock: partial.clock ?? 0,
    piles: partial.piles ?? {},
    sites: partial.sites ?? [],
    jobs: partial.jobs ?? [],
    queue: partial.queue ?? [],
    loopingSites: partial.loopingSites ?? [],
    history: partial.history ?? [],
    baseline: partial.baseline,
  });
}

export function parseScenario(data: unknown): Scenario {
  return scenarioSchema.parse(data);
}

export function emptyWorkspaceBlob(
  pack: GameDocument = emptyDocument(),
): WorkspaceBlob {
  return workspaceBlobSchema.parse({
    dataType: "workspace-blob",
    formatVersion: WORKSPACE_BLOB_VERSION,
    pack,
    scenarios: [],
    activeScenarioId: null,
  });
}

/** Accept a raw game-pack or a workspace-blob. Always returns a blob. */
export function unwrapWorkspace(data: unknown): WorkspaceBlob {
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const rec = data as Record<string, unknown>;
    if (rec.dataType === "workspace-blob") {
      return workspaceBlobSchema.parse(data);
    }
    if (rec.dataType === "game-pack") {
      return emptyWorkspaceBlob(parseDocument(data));
    }
  }
  throw new Error("Expected a game-pack or workspace-blob");
}

export function parseWorkspaceBlob(data: unknown): WorkspaceBlob {
  return unwrapWorkspace(data);
}
