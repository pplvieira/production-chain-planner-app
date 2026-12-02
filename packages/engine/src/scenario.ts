import {
  SCENARIO_HISTORY_CAP,
  emptyScenario,
  parseScenario,
  processFitsSiteType,
  processNeedsSite,
  type GameDocument,
  type Scalar,
  type Scenario,
  type ScenarioJob,
  type ScenarioQueueItem,
  type SiteInstance,
} from "@pcp/schema";
import { toKebabId, uniqueId } from "./convert/ids.js";
import { evalContextFor } from "./effects.js";
import { evalExpr } from "./expr.js";
import { previewProcess, type PreviewResult } from "./preview.js";

export type ScenarioCommand =
  | { op: "scenario.replace"; scenario: unknown }
  | { op: "scenario.reset" }
  | {
      op: "scenario.spawnSite";
      type: string;
      id?: string;
      name?: string;
    }
  | { op: "scenario.removeSite"; id: string }
  | { op: "scenario.setPile"; stock: string; amount: number }
  | {
      op: "scenario.setSiteState";
      id: string;
      key: string;
      value: Scalar;
    }
  | {
      op: "scenario.start";
      processId: string;
      siteInstanceId?: string;
    }
  | {
      /** Append to a site's schedule; starts immediately if the site is free. */
      op: "scenario.enqueue";
      processId: string;
      siteInstanceId: string;
      /** Override pack process duration for this queued (and looping) job. */
      durationOverride?: number;
    }
  | { op: "scenario.cancelQueue"; id: string }
  | { op: "scenario.setSiteLoop"; id: string; loop: boolean }
  | { op: "scenario.step" }
  | { op: "scenario.play"; steps?: number };

export type ScenarioCommandOk = {
  ok: true;
  scenario: Scenario;
  preview?: PreviewResult;
  notice?: string;
};

export type ScenarioCommandErr = {
  ok: false;
  error: string;
  scenario: Scenario;
};

export type ScenarioCommandResult = ScenarioCommandOk | ScenarioCommandErr;

function clone(scenario: Scenario): Scenario {
  return structuredClone(scenario);
}

function pushHistory(scenario: Scenario): Scenario {
  const point = { clock: scenario.clock, piles: { ...scenario.piles } };
  const history = [...scenario.history, point];
  while (history.length > SCENARIO_HISTORY_CAP) history.shift();
  return { ...scenario, history };
}

function captureBaseline(scenario: Scenario): Scenario {
  return {
    ...scenario,
    baseline: {
      piles: { ...scenario.piles },
      sites: structuredClone(scenario.sites),
    },
  };
}

function usedIds(scenario: Scenario): Set<string> {
  return new Set([
    ...scenario.sites.map((s) => s.id),
    ...scenario.jobs.map((j) => j.id),
    ...scenario.queue.map((q) => q.id),
  ]);
}

function siteHasJob(scenario: Scenario, siteInstanceId: string): boolean {
  return scenario.jobs.some((j) => j.siteInstanceId === siteInstanceId);
}

/** Apply outputs + site effects; does not touch history (step records once). */
function completeJob(
  pack: GameDocument,
  scenario: Scenario,
  job: ScenarioJob,
): ScenarioCommandResult {
  const siteInstance = job.siteInstanceId
    ? scenario.sites.find((s) => s.id === job.siteInstanceId)
    : undefined;
  const preview = previewProcess(pack, {
    processId: job.processId,
    siteState: siteInstance?.state,
    clock: scenario.clock,
  });
  if (!preview.canRun) {
    return {
      ok: false,
      error: `cannot complete ${job.processId}: conditions failed`,
      scenario,
    };
  }

  const piles = { ...scenario.piles };
  for (const out of preview.outputs) {
    piles[out.stock] = (piles[out.stock] ?? 0) + out.amount;
  }

  let sites = scenario.sites;
  if (siteInstance) {
    sites = scenario.sites.map((s) =>
      s.id === siteInstance.id ? { ...s, state: { ...preview.nextState } } : s,
    );
  }

  const jobs = scenario.jobs.filter((j) => j.id !== job.id);
  return {
    ok: true,
    scenario: { ...scenario, piles, sites, jobs },
    preview,
  };
}

function maybeLoopRequeue(
  scenario: Scenario,
  processId: string,
  siteInstanceId: string | undefined,
  durationOverride?: number,
): Scenario {
  if (!siteInstanceId || !scenario.loopingSites.includes(siteInstanceId)) {
    return scenario;
  }
  return appendQueue(scenario, processId, siteInstanceId, durationOverride);
}

function appendQueue(
  scenario: Scenario,
  processId: string,
  siteInstanceId: string | undefined,
  durationOverride?: number,
): Scenario {
  const id = uniqueId(`${processId}-wait`, usedIds(scenario));
  const item: ScenarioQueueItem = {
    id,
    processId,
    siteInstanceId,
    ...(durationOverride !== undefined ? { durationOverride } : {}),
  };
  return { ...clone(scenario), queue: [...scenario.queue, item] };
}

function normalizeDurationOverride(
  value: number | undefined,
): { ok: true; value?: number } | { ok: false; error: string } {
  if (value === undefined) return { ok: true };
  if (!Number.isInteger(value) || value < 0) {
    return {
      ok: false,
      error: "durationOverride must be a non-negative integer",
    };
  }
  return { ok: true, value };
}

/**
 * Start a process now (consume inputs, create job or finish instantly).
 * Does not push history — only simulated steps do.
 */
function beginProcess(
  pack: GameDocument,
  scenario: Scenario,
  processId: string,
  siteInstanceId?: string,
  durationOverride?: number,
): ScenarioCommandResult {
  const process = pack.processes.find((p) => p.id === processId);
  if (!process) {
    return { ok: false, error: `process not found: ${processId}`, scenario };
  }

  const override = normalizeDurationOverride(durationOverride);
  if (!override.ok) {
    return { ok: false, error: override.error, scenario };
  }

  let siteInstance: SiteInstance | undefined;
  if (processNeedsSite(process)) {
    if (!siteInstanceId) {
      return {
        ok: false,
        error: `process ${processId} needs a site instance`,
        scenario,
      };
    }
    siteInstance = scenario.sites.find((s) => s.id === siteInstanceId);
    if (!siteInstance) {
      return {
        ok: false,
        error: `site instance not found: ${siteInstanceId}`,
        scenario,
      };
    }
    if (!processFitsSiteType(process, siteInstance.type)) {
      return {
        ok: false,
        error: `process ${processId} cannot run on site type ${siteInstance.type}`,
        scenario,
      };
    }
  }

  const preview = previewProcess(pack, {
    processId,
    siteState: siteInstance?.state,
    clock: scenario.clock,
  });
  if (!preview.canRun) {
    const failed = preview.conditions
      .filter((c) => c.mode === "required" && !c.passed)
      .map((c) => c.expr);
    return {
      ok: false,
      error: `cannot start ${processId}${failed.length ? `: ${failed.join("; ")}` : ""}`,
      scenario,
    };
  }

  const siteType = siteInstance
    ? pack.sites.find((s) => s.id === siteInstance!.type)
    : process.sites[0]
      ? pack.sites.find((s) => s.id === process.sites[0])
      : undefined;
  const ctx = evalContextFor(
    pack,
    siteType,
    siteInstance?.state,
    undefined,
    undefined,
    { clock: scenario.clock },
  );

  const needed: { stock: string; amount: number }[] = [];
  for (const io of process.requiredIn) {
    const value = evalExpr(io.amount, ctx);
    if (typeof value !== "number") {
      return {
        ok: false,
        error: `required input ${io.stock} did not evaluate to a number`,
        scenario,
      };
    }
    needed.push({ stock: io.stock, amount: value });
  }

  for (const need of needed) {
    const have = scenario.piles[need.stock] ?? 0;
    if (have + 1e-9 < need.amount) {
      return {
        ok: false,
        error: `need ${need.amount} ${need.stock}, have ${have}`,
        scenario,
      };
    }
  }

  let next: Scenario = clone(scenario);
  const piles = { ...next.piles };
  for (const need of needed) {
    piles[need.stock] = (piles[need.stock] ?? 0) - need.amount;
  }
  next = { ...next, piles };

  const packDuration = preview.duration?.value ?? 0;
  const duration =
    override.value !== undefined ? override.value : packDuration;
  if (duration <= 0) {
    const finished = completeJob(pack, next, {
      id: "instant",
      processId,
      siteInstanceId,
      remaining: 0,
      ...(override.value !== undefined
        ? { durationOverride: override.value }
        : {}),
    });
    if (!finished.ok) return finished;
    return {
      ok: true,
      scenario: maybeLoopRequeue(
        finished.scenario,
        processId,
        siteInstanceId,
        override.value,
      ),
      preview,
      notice: `Started ${process.name}`,
    };
  }

  const jobId = uniqueId(`${processId}-job`, usedIds(next));
  next = {
    ...next,
    jobs: [
      ...next.jobs,
      {
        id: jobId,
        processId,
        siteInstanceId,
        remaining: duration,
        ...(override.value !== undefined
          ? { durationOverride: override.value }
          : {}),
      },
    ],
  };
  return {
    ok: true,
    scenario: next,
    preview,
    notice: `Started ${process.name}`,
  };
}

function startProcess(
  pack: GameDocument,
  scenario: Scenario,
  processId: string,
  siteInstanceId?: string,
): ScenarioCommandResult {
  const process = pack.processes.find((p) => p.id === processId);
  if (!process) {
    return { ok: false, error: `process not found: ${processId}`, scenario };
  }

  if (
    processNeedsSite(process) &&
    siteInstanceId &&
    siteHasJob(scenario, siteInstanceId)
  ) {
    const next = appendQueue(scenario, processId, siteInstanceId);
    return {
      ok: true,
      scenario: next,
      notice: `Queued ${process.name}`,
    };
  }

  const started = beginProcess(pack, scenario, processId, siteInstanceId);
  if (!started.ok) return started;
  const pumped = pumpQueue(pack, started.scenario);
  return {
    ok: true,
    scenario: pumped.scenario,
    preview: started.preview,
    notice: started.notice,
  };
}

/** Schedule a process on a site; runs now if idle, else waits in order. */
function enqueueAtSite(
  pack: GameDocument,
  scenario: Scenario,
  processId: string,
  siteInstanceId: string,
  durationOverride?: number,
): ScenarioCommandResult {
  const process = pack.processes.find((p) => p.id === processId);
  if (!process) {
    return { ok: false, error: `process not found: ${processId}`, scenario };
  }
  const override = normalizeDurationOverride(durationOverride);
  if (!override.ok) {
    return { ok: false, error: override.error, scenario };
  }
  const siteInstance = scenario.sites.find((s) => s.id === siteInstanceId);
  if (!siteInstance) {
    return {
      ok: false,
      error: `site instance not found: ${siteInstanceId}`,
      scenario,
    };
  }
  if (!processNeedsSite(process)) {
    return {
      ok: false,
      error: `process ${processId} is site-less; start it without a site queue`,
      scenario,
    };
  }
  if (!processFitsSiteType(process, siteInstance.type)) {
    return {
      ok: false,
      error: `process ${processId} cannot run on site type ${siteInstance.type}`,
      scenario,
    };
  }

  const queued = appendQueue(
    scenario,
    processId,
    siteInstanceId,
    override.value,
  );
  const pumped = pumpQueue(pack, queued);
  if (!pumped.ok) return pumped;

  const startedNow = pumped.scenario.jobs.some(
    (j) => j.siteInstanceId === siteInstanceId && j.processId === processId,
  );
  const stillQueued = pumped.scenario.queue.some(
    (q) => q.siteInstanceId === siteInstanceId && q.processId === processId,
  );
  return {
    ok: true,
    scenario: pumped.scenario,
    notice: startedNow
      ? `Started ${process.name}`
      : stillQueued
        ? `Queued ${process.name}`
        : `Scheduled ${process.name}`,
  };
}

/** After a site frees up, try starting the next queued job for free sites. */
function pumpQueue(
  pack: GameDocument,
  scenario: Scenario,
): ScenarioCommandResult {
  let next = clone(scenario);
  const blocked = new Set<string>();
  /** Sites that already ran an instant job this pump — wait for a step before looping. */
  const rested = new Set<string>();
  let guard = 0;
  while (guard < 64 && next.queue.length > 0) {
    guard += 1;
    const index = next.queue.findIndex((item) => {
      const key = item.siteInstanceId ?? "";
      if (blocked.has(key) || rested.has(key)) return false;
      if (item.siteInstanceId && siteHasJob(next, item.siteInstanceId)) {
        return false;
      }
      return true;
    });
    if (index === -1) break;

    const item = next.queue[index]!;
    const attempt = beginProcess(
      pack,
      next,
      item.processId,
      item.siteInstanceId,
      item.durationOverride,
    );
    if (!attempt.ok) {
      // Keep order: leave this item at the head for its site until it can run.
      blocked.add(item.siteInstanceId ?? "");
      continue;
    }
    // Keep any items beginProcess appended (e.g. loop re-queue on instant jobs).
    next = {
      ...attempt.scenario,
      queue: attempt.scenario.queue.filter((q) => q.id !== item.id),
    };
    const packDuration = pack.processes.some((p) => p.id === item.processId)
      ? previewProcess(pack, {
          processId: item.processId,
          siteState: item.siteInstanceId
            ? next.sites.find((s) => s.id === item.siteInstanceId)?.state
            : undefined,
          clock: next.clock,
        }).duration?.value ?? 0
      : 0;
    const duration =
      item.durationOverride !== undefined
        ? item.durationOverride
        : packDuration;
    if (duration <= 0 && item.siteInstanceId) {
      rested.add(item.siteInstanceId);
    }
  }
  return { ok: true, scenario: next };
}

function stepOnce(
  pack: GameDocument,
  scenario: Scenario,
): ScenarioCommandResult {
  let next: Scenario = { ...clone(scenario), clock: scenario.clock + 1 };
  const remainingJobs: ScenarioJob[] = [];
  const jobsAtStart = next.jobs.slice();
  const completed: ScenarioJob[] = [];

  for (const job of jobsAtStart) {
    const remaining = job.remaining - 1;
    if (remaining <= 0) {
      const finished = completeJob(pack, next, { ...job, remaining: 0 });
      if (!finished.ok) return finished;
      next = finished.scenario;
      completed.push(job);
    } else {
      remainingJobs.push({ ...job, remaining });
    }
  }

  next = { ...next, jobs: remainingJobs };
  for (const job of completed) {
    next = maybeLoopRequeue(
      next,
      job.processId,
      job.siteInstanceId,
      job.durationOverride,
    );
  }
  const pumped = pumpQueue(pack, next);
  if (!pumped.ok) return pumped;
  next = pushHistory(pumped.scenario);

  return {
    ok: true,
    scenario: next,
    notice: `Stepped to ${next.clock}`,
  };
}

export function applyScenarioCommand(
  pack: GameDocument,
  scenario: Scenario,
  command: ScenarioCommand,
): ScenarioCommandResult {
  try {
    return applyInner(pack, scenario, command);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      scenario,
    };
  }
}

function applyInner(
  pack: GameDocument,
  scenario: Scenario,
  command: ScenarioCommand,
): ScenarioCommandResult {
  switch (command.op) {
    case "scenario.replace":
      return { ok: true, scenario: parseScenario(command.scenario) };

    case "scenario.reset": {
      const baseline = scenario.baseline ?? {
        piles: {},
        sites: scenario.sites.map((s) => {
          const type = pack.sites.find((t) => t.id === s.type);
          return {
            ...s,
            state: { ...(type?.state ?? {}) },
          };
        }),
      };
      return {
        ok: true,
        scenario: {
          ...clone(scenario),
          clock: 0,
          piles: { ...baseline.piles },
          sites: structuredClone(baseline.sites),
          jobs: [],
          queue: [],
          history: [],
          baseline: structuredClone(baseline),
        },
        notice: "Reset run",
      };
    }

    case "scenario.spawnSite": {
      const type = pack.sites.find((s) => s.id === command.type);
      if (!type) {
        return {
          ok: false,
          error: `site type not found: ${command.type}`,
          scenario,
        };
      }
      const used = usedIds(scenario);
      let id: string;
      if (command.id) {
        id = toKebabId(command.id);
        if (used.has(id)) {
          return {
            ok: false,
            error: `site instance already exists: ${id}`,
            scenario,
          };
        }
        used.add(id);
      } else {
        id = uniqueId(type.id, used);
      }
      const instance: SiteInstance = {
        id,
        type: type.id,
        name: command.name?.trim() || type.name,
        state: { ...type.state },
      };
      let next: Scenario = {
        ...clone(scenario),
        sites: [...scenario.sites, instance],
      };
      if (!next.baseline) {
        next = captureBaseline(next);
      } else {
        next = {
          ...next,
          baseline: {
            piles: { ...next.baseline.piles },
            sites: [...next.baseline.sites, structuredClone(instance)],
          },
        };
      }
      return {
        ok: true,
        scenario: next,
        notice: `Spawned ${instance.name}`,
      };
    }

    case "scenario.removeSite": {
      if (!scenario.sites.some((s) => s.id === command.id)) {
        return {
          ok: false,
          error: `site instance not found: ${command.id}`,
          scenario,
        };
      }
      if (scenario.jobs.some((j) => j.siteInstanceId === command.id)) {
        return {
          ok: false,
          error: `site ${command.id} has a running job`,
          scenario,
        };
      }
      return {
        ok: true,
        scenario: {
          ...clone(scenario),
          sites: scenario.sites.filter((s) => s.id !== command.id),
          loopingSites: scenario.loopingSites.filter((id) => id !== command.id),
          queue: scenario.queue.filter((q) => q.siteInstanceId !== command.id),
          baseline: scenario.baseline
            ? {
                piles: { ...scenario.baseline.piles },
                sites: scenario.baseline.sites.filter((s) => s.id !== command.id),
              }
            : scenario.baseline,
        },
        notice: `Removed ${command.id}`,
      };
    }

    case "scenario.setPile": {
      if (!Number.isFinite(command.amount) || command.amount < 0) {
        return {
          ok: false,
          error: "pile amount must be a non-negative number",
          scenario,
        };
      }
      const piles = { ...scenario.piles, [command.stock]: command.amount };
      let next: Scenario = { ...clone(scenario), piles };
      if (!next.baseline) {
        next = captureBaseline(next);
      } else {
        next = {
          ...next,
          baseline: {
            ...next.baseline,
            piles: { ...next.baseline.piles, [command.stock]: command.amount },
          },
        };
      }
      return { ok: true, scenario: next };
    }

    case "scenario.setSiteState": {
      const key = command.key.trim();
      if (!key) {
        return { ok: false, error: "state key is required", scenario };
      }
      if (!scenario.sites.some((s) => s.id === command.id)) {
        return {
          ok: false,
          error: `site instance not found: ${command.id}`,
          scenario,
        };
      }
      return {
        ok: true,
        scenario: {
          ...clone(scenario),
          sites: scenario.sites.map((s) =>
            s.id === command.id
              ? { ...s, state: { ...s.state, [key]: command.value } }
              : s,
          ),
        },
      };
    }

    case "scenario.start":
      return startProcess(
        pack,
        scenario,
        command.processId,
        command.siteInstanceId,
      );

    case "scenario.enqueue":
      return enqueueAtSite(
        pack,
        scenario,
        command.processId,
        command.siteInstanceId,
        command.durationOverride,
      );

    case "scenario.cancelQueue": {
      if (!scenario.queue.some((q) => q.id === command.id)) {
        return {
          ok: false,
          error: `queue item not found: ${command.id}`,
          scenario,
        };
      }
      return {
        ok: true,
        scenario: {
          ...clone(scenario),
          queue: scenario.queue.filter((q) => q.id !== command.id),
        },
        notice: "Removed from queue",
      };
    }

    case "scenario.setSiteLoop": {
      if (!scenario.sites.some((s) => s.id === command.id)) {
        return {
          ok: false,
          error: `site instance not found: ${command.id}`,
          scenario,
        };
      }
      const loopingSites = command.loop
        ? scenario.loopingSites.includes(command.id)
          ? scenario.loopingSites
          : [...scenario.loopingSites, command.id]
        : scenario.loopingSites.filter((id) => id !== command.id);
      return {
        ok: true,
        scenario: { ...clone(scenario), loopingSites },
        notice: command.loop
          ? `Loop on for ${command.id}`
          : `Loop off for ${command.id}`,
      };
    }

    case "scenario.step":
      return stepOnce(pack, scenario);

    case "scenario.play": {
      const n = command.steps ?? 24;
      if (!Number.isInteger(n) || n < 1) {
        return {
          ok: false,
          error: "play steps must be a positive integer",
          scenario,
        };
      }
      let next = scenario;
      for (let i = 0; i < n; i += 1) {
        const result = stepOnce(pack, next);
        if (!result.ok) return result;
        next = result.scenario;
      }
      return {
        ok: true,
        scenario: next,
        notice: `Played to ${next.clock}`,
      };
    }
  }
}

export function createScenario(id: string, name: string): Scenario {
  return emptyScenario({ id, name });
}

export class ScenarioStore {
  private scenario: Scenario;

  constructor(scenario: Scenario = createScenario("run", "Run")) {
    this.scenario = scenario;
  }

  get(): Scenario {
    return structuredClone(this.scenario);
  }

  apply(pack: GameDocument, command: ScenarioCommand): ScenarioCommandResult {
    const result = applyScenarioCommand(pack, this.scenario, command);
    if (result.ok) this.scenario = result.scenario;
    return result;
  }
}
