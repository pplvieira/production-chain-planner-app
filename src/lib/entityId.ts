const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function nameToKebabId(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "untitled"
  );
}

export function ensureUniqueId(
  proposed: string,
  existingIds: Iterable<string>,
  excludeId?: string,
): string {
  const ids = new Set(existingIds);
  if (excludeId) ids.delete(excludeId);

  let candidate = proposed || "untitled";
  if (!ids.has(candidate)) return candidate;

  let suffix = 2;
  while (ids.has(`${candidate}-${suffix}`)) {
    suffix += 1;
  }
  return `${candidate}-${suffix}`;
}

export function isDuplicateId(
  id: string,
  siblings: { id: string }[],
  excludeId?: string,
): boolean {
  return siblings.some((entry) => entry.id === id && entry.id !== excludeId);
}

export function validateEntityId(
  id: string,
  siblings: { id: string }[],
  excludeId?: string,
): string | null {
  const trimmed = id.trim();
  if (!trimmed) return "ID is required.";
  if (/\s/.test(trimmed)) return "ID cannot contain spaces.";
  if (isDuplicateId(trimmed, siblings, excludeId)) {
    return "ID must be unique.";
  }
  return null;
}

export function inferIdLinkedToName(id: string, name: string): boolean {
  if (UUID_PATTERN.test(id)) return false;
  if (!name.trim()) return true;
  const base = nameToKebabId(name);
  if (id === base) return true;
  const suffixMatch = id.match(/^(.+)-(\d+)$/);
  if (suffixMatch && suffixMatch[1] === base) return true;
  return false;
}

export interface NamedEntityDraft {
  name: string;
  id: string;
  idLinkedToName: boolean;
}

export function applyNameToDraft<T extends NamedEntityDraft>(
  draft: T,
  name: string,
  siblingIds: string[],
  loadedId: string,
): T {
  if (draft.idLinkedToName) {
    const id = ensureUniqueId(nameToKebabId(name), siblingIds, loadedId);
    return { ...draft, name, id };
  }
  return { ...draft, name };
}

export function applyIdLinkedToDraft<T extends NamedEntityDraft>(
  draft: T,
  idLinkedToName: boolean,
  siblingIds: string[],
  loadedId: string,
): T {
  if (idLinkedToName) {
    return {
      ...draft,
      idLinkedToName: true,
      id: ensureUniqueId(nameToKebabId(draft.name), siblingIds, loadedId),
    };
  }
  return { ...draft, idLinkedToName: false };
}

export function applyCustomIdToDraft<T extends NamedEntityDraft>(
  draft: T,
  id: string,
): T {
  return { ...draft, id, idLinkedToName: false };
}

export function resolveImportedEntityId(
  rawId: unknown,
  name: string,
  usedIds: Set<string>,
): { id: string; idLinkedToName: boolean } {
  const trimmedName = name.trim();
  const explicitId =
    typeof rawId === "string" && rawId.trim() ? rawId.trim() : "";

  if (explicitId) {
    const id = ensureUniqueId(explicitId, usedIds);
    usedIds.add(id);
    return {
      id,
      idLinkedToName: inferIdLinkedToName(id, trimmedName),
    };
  }

  const id = ensureUniqueId(nameToKebabId(trimmedName), usedIds);
  usedIds.add(id);
  return { id, idLinkedToName: true };
}
