import { z } from "zod";

/** kebab-case ids and field keys: wheat-grain, pest-pressure */
export const kebabIdSchema = z
  .string()
  .min(1)
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, "must be kebab-case");

export const CORE_FIELD_KEYS = [
  "id",
  "name",
  "tags",
  "ticker",
  "requiredIn",
  "optionalIn",
  "outputs",
  "site",
  "duration",
  "conditions",
  "effects",
  "phases",
  "state",
  "custom",
] as const;

export type CoreFieldKey = (typeof CORE_FIELD_KEYS)[number];

export function isCoreFieldKey(key: string): boolean {
  return (CORE_FIELD_KEYS as readonly string[]).includes(key);
}
