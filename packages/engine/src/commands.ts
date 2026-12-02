import {
  emptyDocument,
  isCoreFieldKey,
  parseDocument,
  fieldDefSchema,
  processSchema,
  siteSchema,
  stockSchema,
  tagSchema,
  type GameDocument,
  type Process,
  type TagAppliesTo,
} from "@pcp/schema";
import { ExprError, assertExpr } from "./expr.js";
import {
  previewProcess,
  type PreviewInput,
  type PreviewResult,
} from "./preview.js";

export type Command =
  | { op: "document.reset"; document?: Partial<GameDocument> }
  | { op: "document.replace"; document: unknown }
  | { op: "document.merge"; document: unknown }
  | { op: "stock.upsert"; stock: unknown }
  | { op: "stock.remove"; id: string }
  | { op: "site.upsert"; site: unknown }
  | { op: "site.remove"; id: string }
  | { op: "process.upsert"; process: unknown }
  | { op: "process.remove"; id: string }
  | { op: "tag.upsert"; tag: unknown }
  | { op: "tag.remove"; id: string }
  | { op: "fieldDef.upsert"; fieldDef: unknown }
  | { op: "fieldDef.remove"; key: string }
  | { op: "process.preview"; preview: PreviewInput }
  | { op: "process.apply"; preview: PreviewInput };

export type CommandOk = {
  ok: true;
  document: GameDocument;
  preview?: PreviewResult;
};

export type CommandErr = {
  ok: false;
  error: string;
  document: GameDocument;
};

export type CommandResult = CommandOk | CommandErr;

function clone(doc: GameDocument): GameDocument {
  return structuredClone(doc);
}

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const index = list.findIndex((x) => x.id === item.id);
  if (index === -1) return [...list, item];
  const next = list.slice();
  next[index] = item;
  return next;
}

function removeById<T extends { id: string }>(
  list: T[],
  id: string,
): { list: T[]; found: boolean } {
  const next = list.filter((x) => x.id !== id);
  return { list: next, found: next.length !== list.length };
}

function assertProcessExprs(process: Process): void {
  for (const io of [...process.requiredIn, ...process.optionalIn, ...process.outputs]) {
    assertExpr(io.amount);
  }
  if (process.duration !== undefined) assertExpr(process.duration);
  for (const condition of process.conditions) {
    assertExpr(condition.expr);
  }
  for (const effect of process.effects) {
    assertExpr(effect.expr);
  }
}

function mergeDocs(base: GameDocument, incoming: GameDocument): GameDocument {
  let fieldDefs = base.fieldDefs.slice();
  for (const def of incoming.fieldDefs) {
    const i = fieldDefs.findIndex((d) => d.key === def.key);
    if (i === -1) fieldDefs = [...fieldDefs, def];
    else {
      const copy = fieldDefs.slice();
      copy[i] = def;
      fieldDefs = copy;
    }
  }
  return parseDocument({
    ...base,
    name: incoming.name || base.name,
    env: { ...base.env, ...incoming.env },
    constants: { ...base.constants, ...incoming.constants },
    fieldDefs,
    tags: mergeById(base.tags, incoming.tags),
    stocks: mergeById(base.stocks, incoming.stocks),
    sites: mergeById(base.sites, incoming.sites),
    processes: mergeById(base.processes, incoming.processes),
  });
}

function mergeById<T extends { id: string }>(base: T[], incoming: T[]): T[] {
  let next = base.slice();
  for (const item of incoming) {
    next = upsertById(next, item);
  }
  return next;
}

export function applyCommand(
  document: GameDocument,
  command: Command,
): CommandResult {
  try {
    return applyCommandInner(document, command);
  } catch (err) {
    const message =
      err instanceof ExprError || err instanceof Error
        ? err.message
        : String(err);
    return { ok: false, error: message, document };
  }
}

function applyCommandInner(
  document: GameDocument,
  command: Command,
): CommandResult {
  switch (command.op) {
    case "document.reset":
      return { ok: true, document: emptyDocument(command.document) };
    case "document.replace":
      return { ok: true, document: parseDocument(command.document) };
    case "document.merge": {
      const incoming = parseDocument(command.document);
      for (const process of incoming.processes) assertProcessExprs(process);
      return { ok: true, document: mergeDocs(document, incoming) };
    }
    case "stock.upsert": {
      const stock = stockSchema.parse(command.stock);
      return {
        ok: true,
        document: { ...clone(document), stocks: upsertById(document.stocks, stock) },
      };
    }
    case "stock.remove": {
      const { list, found } = removeById(document.stocks, command.id);
      if (!found) return { ok: false, error: `stock not found: ${command.id}`, document };
      return { ok: true, document: { ...clone(document), stocks: list } };
    }
    case "site.upsert": {
      const site = siteSchema.parse(command.site);
      return {
        ok: true,
        document: { ...clone(document), sites: upsertById(document.sites, site) },
      };
    }
    case "site.remove": {
      const { list, found } = removeById(document.sites, command.id);
      if (!found) return { ok: false, error: `site not found: ${command.id}`, document };
      return { ok: true, document: { ...clone(document), sites: list } };
    }
    case "process.upsert": {
      const process = processSchema.parse(command.process);
      assertProcessExprs(process);
      return {
        ok: true,
        document: {
          ...clone(document),
          processes: upsertById(document.processes, process),
        },
      };
    }
    case "process.remove": {
      const { list, found } = removeById(document.processes, command.id);
      if (!found) {
        return { ok: false, error: `process not found: ${command.id}`, document };
      }
      return { ok: true, document: { ...clone(document), processes: list } };
    }
    case "tag.upsert": {
      const tag = tagSchema.parse(command.tag);
      return {
        ok: true,
        document: {
          ...clone(document),
          tags: upsertById(document.tags, tag),
        },
      };
    }
    case "tag.remove": {
      const { list, found } = removeById(document.tags, command.id);
      if (!found) {
        return { ok: false, error: `tag not found: ${command.id}`, document };
      }
      const kind = document.tags.find((t) => t.id === command.id)?.appliesTo;
      const strip = <T extends { tags: string[] }>(rows: T[]): T[] =>
        rows.map((row) =>
          row.tags.includes(command.id)
            ? { ...row, tags: row.tags.filter((t) => t !== command.id) }
            : row,
        );
      let stocks = document.stocks;
      let sites = document.sites;
      let processes = document.processes;
      const applies: TagAppliesTo | undefined = kind;
      if (!applies || applies === "stock") stocks = strip(stocks);
      if (!applies || applies === "site") sites = strip(sites);
      if (!applies || applies === "process") processes = strip(processes);
      return {
        ok: true,
        document: {
          ...clone(document),
          tags: list,
          stocks,
          sites,
          processes,
        },
      };
    }
    case "fieldDef.upsert": {
      const fieldDef = fieldDefSchema.parse(command.fieldDef);
      if (isCoreFieldKey(fieldDef.key)) {
        return {
          ok: false,
          error: `cannot overwrite core field ${fieldDef.key}`,
          document,
        };
      }
      const defs = document.fieldDefs.slice();
      const i = defs.findIndex((d) => d.key === fieldDef.key);
      if (i === -1) defs.push(fieldDef);
      else defs[i] = fieldDef;
      return { ok: true, document: { ...clone(document), fieldDefs: defs } };
    }
    case "fieldDef.remove": {
      if (isCoreFieldKey(command.key)) {
        return {
          ok: false,
          error: `cannot delete core field ${command.key}`,
          document,
        };
      }
      const fieldDefs = document.fieldDefs.filter((d) => d.key !== command.key);
      if (fieldDefs.length === document.fieldDefs.length) {
        return { ok: false, error: `field def not found: ${command.key}`, document };
      }
      return { ok: true, document: { ...clone(document), fieldDefs } };
    }
    case "process.preview": {
      const preview = previewProcess(document, command.preview);
      return { ok: true, document, preview };
    }
    case "process.apply": {
      return {
        ok: false,
        error:
          "process.apply no longer writes the type pack; use scenario.start on a Run",
        document,
      };
    }
  }
}
