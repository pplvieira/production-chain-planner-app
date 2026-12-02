import { emptyDocument, type GameDocument, type Io, type Process, type Site, type Stock } from "@pcp/schema";
import { toKebabId, uniqueId } from "./ids.js";

/** One PCC / dsp.txt line: `outputs; time; factory; ingredients…` */
export type PccLine = {
  outputs: Io[];
  duration: number;
  factory: string;
  ingredients: Io[];
  source: string;
};

function parseIoChunk(chunk: string): Io {
  const trimmed = chunk.trim();
  if (!trimmed) throw new Error("empty PCC amount");
  const bits = trimmed.split(",").map((b) => b.trim());
  if (bits.length >= 2 && Number.isFinite(Number(bits[0]))) {
    return { stock: toKebabId(bits.slice(1).join("-")), amount: Number(bits[0]) };
  }
  return { stock: toKebabId(trimmed), amount: 1 };
}

function parseIoList(part: string, joiner: string): Io[] {
  return part
    .split(joiner)
    .map((c) => c.trim())
    .filter(Boolean)
    .map(parseIoChunk);
}

export function parsePccLine(source: string): PccLine | null {
  const line = source.trim();
  if (!line || line.startsWith("#")) return null;
  const tokens = line.split(";").map((t) => t.trim());
  if (tokens.length < 3) {
    throw new Error(`PCC line needs outputs; time; factory: ${line}`);
  }
  const duration = Number(tokens[1]);
  if (!Number.isFinite(duration)) {
    throw new Error(`PCC duration is not a number: ${tokens[1]}`);
  }
  return {
    outputs: parseIoList(tokens[0], "+"),
    duration,
    factory: tokens[2],
    ingredients: tokens.slice(3).flatMap((part) => parseIoList(part, "+")),
    source: line,
  };
}

export function parsePccText(text: string): PccLine[] {
  const lines: PccLine[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const parsed = parsePccLine(raw);
    if (parsed) lines.push(parsed);
  }
  return lines;
}

export function documentFromPcc(
  text: string,
  meta: { gameId?: string; name?: string } = {},
): GameDocument {
  const rows = parsePccText(text);
  const usedStocks = new Set<string>();
  const usedSites = new Set<string>();
  const usedProcesses = new Set<string>();
  const stocks: Stock[] = [];
  const sites: Site[] = [];
  const processes: Process[] = [];

  function ensureStock(id: string) {
    if (usedStocks.has(id)) return;
    usedStocks.add(id);
    stocks.push({ id, name: id, tags: [], custom: {} });
  }

  function ensureSite(factory: string): string {
    const existing = sites.find((s) => s.name === factory);
    if (existing) return existing.id;
    const id = uniqueId(factory, usedSites);
    sites.push({
      id,
      name: factory,
      tags: [],
      phases: [],
      state: {},
      custom: {},
    });
    return id;
  }

  for (const row of rows) {
    for (const io of [...row.outputs, ...row.ingredients]) ensureStock(io.stock);
    const siteId = ensureSite(row.factory);
    const processId = uniqueId(
      `${row.outputs[0]?.stock ?? "out"}-at-${siteId}`,
      usedProcesses,
    );
    processes.push({
      id: processId,
      name: processId,
      tags: [],
      sites: [siteId],
      anySite: false,
      requiredIn: row.ingredients,
      optionalIn: [],
      outputs: row.outputs,
      duration: row.duration,
      conditions: [],
      effects: [],
      custom: { pcc: row.source },
    });
  }

  return emptyDocument({
    gameId: meta.gameId ?? "pcc-import",
    name: meta.name ?? "PCC import",
    stocks,
    sites,
    processes,
  });
}

function formatIo(io: Io): string {
  if (typeof io.amount === "number" && io.amount !== 1) {
    return `${io.amount},${io.stock}`;
  }
  if (typeof io.amount === "string") return `1,${io.stock}`;
  return io.stock;
}

/** Definitions only. Formula amounts become 1 plus a comment — PCC has no Expr. */
export function documentToPcc(document: GameDocument): string {
  const lines: string[] = [
    `# ${document.name} (${document.gameId})`,
    "# outputs; time; factory; ingredients",
  ];
  for (const process of document.processes) {
    const formulaNotes = [...process.requiredIn, ...process.outputs]
      .filter((io) => typeof io.amount === "string")
      .map((io) => `# ${process.id} ${io.stock} expr: ${io.amount}`);
    lines.push(...formulaNotes);
    const outputs =
      process.outputs.length > 0
        ? process.outputs.map(formatIo).join("+")
        : process.id;
    const duration =
      typeof process.duration === "number" ? process.duration : 0;
    const factory = process.sites[0] ?? "none";
    const ingredients = process.requiredIn.map(formatIo);
    const parts = [outputs, String(duration), factory, ...ingredients];
    lines.push(parts.join(";"));
  }
  return lines.join("\n") + "\n";
}
