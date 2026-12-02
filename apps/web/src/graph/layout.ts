import ELK from "elkjs/lib/elk.bundled.js";
import type { Edge, Node } from "@xyflow/react";
import type { ProcessGraph } from "@pcp/engine";
import { NODE_SIZE } from "./kinds";
import type { ChainNode, ChainNodeData } from "./nodes";

const elk = new ELK();

/** Sugiyama layered layout (same family as Graphviz dot / Machinations resource graphs). */
const ELK_OPTIONS: Record<string, string> = {
  "elk.algorithm": "layered",
  "elk.direction": "RIGHT",
  "elk.edgeRouting": "ORTHOGONAL",
  "elk.separateConnectedComponents": "true",
  "elk.spacing.nodeNode": "48",
  "elk.spacing.edgeNode": "28",
  "elk.spacing.componentComponent": "72",
  "elk.layered.spacing.nodeNodeBetweenLayers": "92",
  "elk.layered.spacing.edgeNodeBetweenLayers": "36",
  "elk.layered.crossingMinimization.strategy": "LAYER_SWEEP",
  "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
  "elk.layered.layering.strategy": "NETWORK_SIMPLEX",
  "elk.layered.allowNonFlowPortsToSwitchSides": "true",
};

function portSide(handle: string): "WEST" | "EAST" | "NORTH" | "SOUTH" {
  if (handle.endsWith("__in")) return "WEST";
  if (handle.endsWith("__out")) return "EAST";
  if (handle.endsWith("__site")) return "NORTH";
  return "EAST";
}

function shortenLabel(label: string | undefined): string | undefined {
  if (!label) return undefined;
  if (label.length > 10 || /[a-zA-Z*]/.test(label)) return "ƒ";
  return label;
}

export async function layoutProcessGraph(graph: ProcessGraph): Promise<{
  nodes: Node<ChainNodeData, ChainNode["type"]>[];
  edges: Edge[];
}> {
  const ioTargets = new Set(
    graph.edges.filter((e) => e.kind === "io").map((e) => e.target),
  );

  const children = graph.nodes.map((n) => {
    const size = NODE_SIZE[n.kind];
    const handles =
      n.kind === "process"
        ? [`${n.id}__in`, `${n.id}__out`, `${n.id}__site`]
        : n.kind === "site"
          ? [`${n.id}__out`]
          : [`${n.id}__in`, `${n.id}__out`];
    const isSourceStock =
      (n.kind === "stock" || n.kind === "external") && !ioTargets.has(n.id);
    return {
      id: n.id,
      width: size.width,
      height: size.height,
      layoutOptions: {
        "elk.portConstraints": "FIXED_SIDE",
        ...(isSourceStock
          ? { "elk.layered.layering.layerConstraint": "FIRST" }
          : {}),
      },
      ports: handles.map((handle) => ({
        id: handle,
        layoutOptions: {
          "elk.port.side":
            n.kind === "site" && handle.endsWith("__out")
              ? "SOUTH"
              : portSide(handle),
        },
      })),
    };
  });

  const laid = await elk.layout({
    id: "root",
    layoutOptions: ELK_OPTIONS,
    children,
    edges: graph.edges.map((e) => ({
      id: e.id,
      sources: [e.sourceHandle],
      targets: [e.targetHandle],
    })),
  });

  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const nodes: Node<ChainNodeData, ChainNode["type"]>[] = (laid.children ?? []).map(
    (child) => {
      const meta = byId.get(child.id);
      if (!meta) {
        throw new Error(`ELK returned unknown node ${child.id}`);
      }
      return {
        id: meta.id,
        type: meta.kind,
        position: { x: child.x ?? 0, y: child.y ?? 0 },
        data: {
          label: meta.label,
          kind: meta.kind,
          entityId: meta.entityId,
        },
        width: NODE_SIZE[meta.kind].width,
        height: NODE_SIZE[meta.kind].height,
      };
    },
  );

  const edges: Edge[] = graph.edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle,
    targetHandle: e.targetHandle,
    label: shortenLabel(e.label),
    type: e.kind === "site" ? "straight" : "smoothstep",
    animated: false,
    style: {
      stroke: e.kind === "site" ? "#4a7d8c" : "#7a6e62",
      strokeWidth: 1.4,
    },
    labelStyle: { fill: "#7a6e62", fontSize: 10 },
  }));

  return { nodes, edges };
}
