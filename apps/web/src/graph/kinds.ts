import type { GraphNodeKind } from "@pcp/engine";

export const NODE_SIZE: Record<GraphNodeKind, { width: number; height: number }> = {
  stock: { width: 96, height: 96 },
  external: { width: 96, height: 96 },
  process: { width: 188, height: 72 },
  site: { width: 112, height: 112 },
};

export const KIND_COLOR: Record<GraphNodeKind, string> = {
  stock: "#5c8a62",
  process: "#c9842a",
  site: "#4a7d8c",
  external: "#7a6e62",
};
