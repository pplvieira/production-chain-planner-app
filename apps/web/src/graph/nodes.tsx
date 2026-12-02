import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { GraphNodeKind } from "@pcp/engine";
import { KIND_COLOR, NODE_SIZE } from "./kinds";

export type ChainNodeData = {
  label: string;
  kind: GraphNodeKind;
  entityId: string;
};

export type ChainNode = Node<ChainNodeData, GraphNodeKind>;

function handleId(nodeId: string, handle: "in" | "out" | "site"): string {
  return `${nodeId}__${handle}`;
}

function Label({
  children,
  fill,
}: {
  children: string;
  fill: string;
}) {
  return (
    <div
      className="pointer-events-none px-2 text-center text-[11px] leading-tight font-medium"
      style={{ color: fill }}
    >
      {children}
    </div>
  );
}

export function StockNode({ id, data, selected }: NodeProps<ChainNode>) {
  const { width, height } = NODE_SIZE.stock;
  const color = KIND_COLOR.stock;
  return (
    <div
      style={{ width, height }}
      className="relative"
      role="button"
      tabIndex={0}
      aria-label={`Stock ${data.label}`}
    >
      <Handle
        id={handleId(id, "in")}
        type="target"
        position={Position.Left}
        isConnectable={false}
        className="!h-2 !w-2 !border-0"
        style={{ background: color }}
      />
      <svg viewBox="0 0 96 96" width={width} height={height} aria-hidden>
        <circle
          cx="48"
          cy="48"
          r="42"
          fill="#24382c"
          stroke={color}
          strokeWidth={selected ? 3 : 2}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <Label fill="#d7ead9">{data.label}</Label>
      </div>
      <Handle
        id={handleId(id, "out")}
        type="source"
        position={Position.Right}
        isConnectable={false}
        className="!h-2 !w-2 !border-0"
        style={{ background: color }}
      />
    </div>
  );
}

export function ExternalNode({ id, data, selected }: NodeProps<ChainNode>) {
  const { width, height } = NODE_SIZE.external;
  const color = KIND_COLOR.external;
  return (
    <div
      style={{ width, height }}
      className="relative"
      role="button"
      tabIndex={0}
      aria-label={`External stock ${data.label}`}
    >
      <Handle
        id={handleId(id, "in")}
        type="target"
        position={Position.Left}
        isConnectable={false}
        className="!h-2 !w-2 !border-0"
        style={{ background: color }}
      />
      <svg viewBox="0 0 96 96" width={width} height={height} aria-hidden>
        <circle
          cx="48"
          cy="48"
          r="42"
          fill="#1a1610"
          stroke={color}
          strokeWidth={selected ? 3 : 2}
          strokeDasharray="6 5"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <Label fill="#c4bba6">{data.label}</Label>
      </div>
      <Handle
        id={handleId(id, "out")}
        type="source"
        position={Position.Right}
        isConnectable={false}
        className="!h-2 !w-2 !border-0"
        style={{ background: color }}
      />
    </div>
  );
}

export function ProcessNode({ id, data, selected }: NodeProps<ChainNode>) {
  const { width, height } = NODE_SIZE.process;
  const color = KIND_COLOR.process;
  return (
    <div
      style={{ width, height }}
      className="relative"
      role="button"
      tabIndex={0}
      aria-label={`Process ${data.label}`}
    >
      <Handle
        id={handleId(id, "site")}
        type="target"
        position={Position.Top}
        isConnectable={false}
        className="!h-2 !w-2 !border-0"
        style={{ background: KIND_COLOR.site }}
      />
      <Handle
        id={handleId(id, "in")}
        type="target"
        position={Position.Left}
        isConnectable={false}
        className="!h-2 !w-2 !border-0"
        style={{ background: color }}
      />
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden>
        <rect
          x="2"
          y="2"
          width={width - 4}
          height={height - 4}
          rx="8"
          fill="#3a2810"
          stroke={color}
          strokeWidth={selected ? 3 : 2}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <Label fill="#f0e4ce">{data.label}</Label>
      </div>
      <Handle
        id={handleId(id, "out")}
        type="source"
        position={Position.Right}
        isConnectable={false}
        className="!h-2 !w-2 !border-0"
        style={{ background: color }}
      />
    </div>
  );
}

export function SiteNode({ id, data, selected }: NodeProps<ChainNode>) {
  const { width, height } = NODE_SIZE.site;
  const color = KIND_COLOR.site;
  return (
    <div
      style={{ width, height }}
      className="relative"
      role="button"
      tabIndex={0}
      aria-label={`Site ${data.label}`}
    >
      <svg viewBox="0 0 112 112" width={width} height={height} aria-hidden>
        <polygon
          points="56,8 104,56 56,104 8,56"
          fill="#1c3238"
          stroke={color}
          strokeWidth={selected ? 3 : 2}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center px-3">
        <Label fill="#d4e8f4">{data.label}</Label>
      </div>
      <Handle
        id={handleId(id, "out")}
        type="source"
        position={Position.Bottom}
        isConnectable={false}
        className="!h-2 !w-2 !border-0"
        style={{ background: color }}
      />
    </div>
  );
}

export const chainNodeTypes = {
  stock: StockNode,
  external: ExternalNode,
  process: ProcessNode,
  site: SiteNode,
};
