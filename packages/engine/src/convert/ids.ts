const KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export function toKebabId(raw: string): string {
  const base = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (KEBAB.test(base)) return base;
  const prefixed = `id-${base}`.replace(/-+/g, "-").replace(/-$/, "");
  if (KEBAB.test(prefixed)) return prefixed;
  return "untitled";
}

export function uniqueId(base: string, used: Set<string>): string {
  let id = toKebabId(base);
  if (!used.has(id)) {
    used.add(id);
    return id;
  }
  let n = 2;
  while (used.has(`${id}-${n}`)) n += 1;
  const next = `${id}-${n}`;
  used.add(next);
  return next;
}
