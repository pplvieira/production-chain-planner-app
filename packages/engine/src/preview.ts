import type { GameDocument, Scalar } from "@pcp/schema";
import { applyEffects, evalContextFor } from "./effects.js";
import { ExprError, evalExpr } from "./expr.js";

export type PreviewInput = {
  processId: string;
  siteState?: Record<string, Scalar>;
  env?: Record<string, Scalar>;
  inputs?: Record<string, number>;
  /** Scenario clock when previewing inside a run (defaults to 0). */
  clock?: number;
};

export type ConditionResult = {
  expr: string;
  mode: "required" | "modifier";
  passed: boolean;
  value: Scalar;
};

export type PreviewResult = {
  processId: string;
  formula: Record<string, string | number>;
  canRun: boolean;
  conditions: ConditionResult[];
  outputs: { stock: string; amount: number; formula: string | number }[];
  duration?: { value: number; formula: string | number };
  nextState: Record<string, Scalar>;
};

export function previewProcess(
  document: GameDocument,
  input: PreviewInput,
): PreviewResult {
  const process = document.processes.find((p) => p.id === input.processId);
  if (!process) {
    throw new ExprError(`process not found: ${input.processId}`);
  }
  const siteTypeId = process.sites[0];
  const site = siteTypeId
    ? document.sites.find((s) => s.id === siteTypeId)
    : undefined;
  const ctx = evalContextFor(
    document,
    site,
    input.siteState,
    input.env,
    input.inputs,
    { clock: input.clock ?? 0 },
  );

  const conditions: ConditionResult[] = process.conditions.map((condition) => {
    const value = evalExpr(condition.expr, ctx);
    const passed = value === true || value === 1;
    return { expr: condition.expr, mode: condition.mode, passed, value };
  });

  const canRun = conditions.every((c) => c.mode !== "required" || c.passed);

  const outputs = process.outputs.map((io) => {
    const amount = evalExpr(io.amount, ctx);
    if (typeof amount !== "number") {
      throw new ExprError(`output ${io.stock} did not evaluate to a number`);
    }
    return { stock: io.stock, amount, formula: io.amount };
  });

  let duration: PreviewResult["duration"];
  if (process.duration !== undefined) {
    const value = evalExpr(process.duration, ctx);
    if (typeof value !== "number") {
      throw new ExprError("duration did not evaluate to a number");
    }
    duration = { value, formula: process.duration };
  }

  const startState = {
    ...(site?.state ?? {}),
    ...(input.siteState ?? {}),
  };
  const nextState = canRun
    ? (applyEffects(startState, process.effects, ctx) as Record<string, Scalar>)
    : startState;

  const formula: Record<string, string | number> = {};
  for (const out of outputs) formula[out.stock] = out.formula;

  return {
    processId: process.id,
    formula,
    canRun,
    conditions,
    outputs,
    duration,
    nextState,
  };
}

/** Pack duration, or a queue/job override when provided. Instant processes resolve to 0. */
export function scheduledDuration(
  pack: GameDocument,
  processId: string,
  opts?: {
    siteState?: Record<string, Scalar>;
    clock?: number;
    durationOverride?: number;
  },
): number {
  if (opts?.durationOverride !== undefined) return opts.durationOverride;
  return (
    previewProcess(pack, {
      processId,
      siteState: opts?.siteState,
      clock: opts?.clock,
    }).duration?.value ?? 0
  );
}
