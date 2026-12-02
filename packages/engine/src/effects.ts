import type { Effect, GameDocument, Site } from "@pcp/schema";
import { ExprError, evalExpr, type EvalContext } from "./expr.js";

export function evalContextFor(
  document: GameDocument,
  site: Site | undefined,
  siteState: Record<string, unknown> | undefined,
  env: Record<string, unknown> | undefined,
  inputs: Record<string, number> | undefined,
  extras: Record<string, unknown> = {},
): EvalContext {
  const clock =
    typeof extras.clock === "number" ? extras.clock : (extras.clock ?? 0);
  return {
    site: { ...(site?.state ?? {}), ...(siteState ?? {}) },
    env: { ...document.env, ...(env ?? {}) },
    in: inputs ?? {},
    opt: inputs ?? {},
    clock: typeof clock === "number" ? clock : 0,
    run: { clock: typeof clock === "number" ? clock : 0 },
    ...document.constants,
    ...extras,
  };
}

export function applyEffects(
  state: Record<string, unknown>,
  effects: Effect[],
  ctx: EvalContext,
): Record<string, unknown> {
  const next = { ...state };
  for (const effect of effects) {
    const value = evalExpr(effect.expr, { ...ctx, site: next });
    if (effect.op === "set") {
      next[effect.path] = value;
    } else {
      const current = next[effect.path];
      const n = typeof current === "number" ? current : 0;
      if (typeof value !== "number") {
        throw new ExprError(`add effect on ${effect.path} needs a number`);
      }
      next[effect.path] = n + value;
    }
  }
  return next;
}
