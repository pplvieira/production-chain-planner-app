import type { GameDocument } from "@pcp/schema";

export type GraphNodeKind = "stock" | "process" | "site" | "external";

export type GraphNode = {
  id: string;
  kind: GraphNodeKind;
  label: string;
  entityId: string;
};

export type GraphEdge = {
  id: string;
  source: string;
  target: string;
  sourceHandle: string;
  targetHandle: string;
  label?: string;
  kind: "io" | "site";
};

export type ProcessGraph = {
  nodes: GraphNode[];
  edges: GraphEdge[];
};

function stockNodeId(stockId: string, external: boolean): string {
  return external ? `ext:${stockId}` : `stock:${stockId}`;
}

function port(nodeId: string, handle: "in" | "out" | "site"): string {
  return `${nodeId}__${handle}`;
}

/** Topology only. Positions come from a layered drawing engine in the UI. */
export function buildGraph(document: GameDocument): ProcessGraph {
  const known = new Map(document.stocks.map((s) => [s.id, s]));
  const mentioned = new Set<string>();
  const usedSites = new Set<string>();

  for (const process of document.processes) {
    for (const io of [...process.requiredIn, ...process.optionalIn, ...process.outputs]) {
      mentioned.add(io.stock);
    }
    for (const siteId of process.sites) usedSites.add(siteId);
  }

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  for (const id of [...mentioned].sort()) {
    const external = !known.has(id);
    nodes.push({
      id: stockNodeId(id, external),
      kind: external ? "external" : "stock",
      label: known.get(id)?.name ?? id,
      entityId: id,
    });
  }

  for (const site of document.sites) {
    if (!usedSites.has(site.id)) continue;
    nodes.push({
      id: `site:${site.id}`,
      kind: "site",
      label: site.name,
      entityId: site.id,
    });
  }

  for (const process of document.processes) {
    const processId = `process:${process.id}`;
    nodes.push({
      id: processId,
      kind: "process",
      label: process.name,
      entityId: process.id,
    });
    for (const typeId of process.sites) {
      const siteId = `site:${typeId}`;
      edges.push({
        id: `site-${typeId}-${process.id}`,
        source: siteId,
        target: processId,
        sourceHandle: port(siteId, "out"),
        targetHandle: port(processId, "site"),
        kind: "site",
      });
    }
    for (const io of [...process.requiredIn, ...process.optionalIn]) {
      const external = !known.has(io.stock);
      const source = stockNodeId(io.stock, external);
      edges.push({
        id: `in-${process.id}-${io.stock}`,
        source,
        target: processId,
        sourceHandle: port(source, "out"),
        targetHandle: port(processId, "in"),
        label: String(io.amount),
        kind: "io",
      });
    }
    for (const io of process.outputs) {
      const external = !known.has(io.stock);
      const target = stockNodeId(io.stock, external);
      edges.push({
        id: `out-${process.id}-${io.stock}`,
        source: processId,
        target,
        sourceHandle: port(processId, "out"),
        targetHandle: port(target, "in"),
        label: String(io.amount),
        kind: "io",
      });
    }
  }

  return { nodes, edges };
}

export type SeriesPoint = {
  id: string;
  name: string;
  value: number;
};

/** Numeric series the dashboard can plot. Names come from the pack, never hardcoded. */
export function listSeriesFields(document: GameDocument): string[] {
  const fields = new Set<string>();
  for (const process of document.processes) {
    if (process.duration !== undefined) fields.add("duration");
    for (const [key, value] of Object.entries(process.custom)) {
      if (typeof value === "number") fields.add(key);
    }
  }
  return [...fields].sort();
}

export function seriesForField(
  document: GameDocument,
  field: string,
): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  for (const process of document.processes) {
    if (field === "duration") {
      if (typeof process.duration === "number") {
        points.push({ id: process.id, name: process.name, value: process.duration });
      }
      continue;
    }
    const custom = process.custom[field];
    if (typeof custom === "number") {
      points.push({ id: process.id, name: process.name, value: custom });
    }
  }
  return points;
}
