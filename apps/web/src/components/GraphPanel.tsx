import { useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeMouseHandler,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { buildGraph } from "@pcp/engine";
import { usePackStore } from "../usePackStore";
import { KIND_COLOR } from "../graph/kinds";
import { layoutProcessGraph } from "../graph/layout";
import { chainNodeTypes, type ChainNodeData } from "../graph/nodes";
import { EntityInspector } from "./inspect/EntityInspector";

function Legend() {
  return (
    <ul className="flex flex-wrap items-center gap-4 px-4 py-2 text-sm text-iron">
      <li className="flex items-center gap-1.5">
        <svg width="14" height="14" aria-hidden>
          <circle cx="7" cy="7" r="6" fill="#24382c" stroke={KIND_COLOR.stock} />
        </svg>
        Stock
      </li>
      <li className="flex items-center gap-1.5">
        <svg width="22" height="14" aria-hidden>
          <rect
            x="1"
            y="2"
            width="20"
            height="10"
            rx="2"
            fill="#3a2810"
            stroke={KIND_COLOR.process}
          />
        </svg>
        Process
      </li>
      <li className="flex items-center gap-1.5">
        <svg width="14" height="14" aria-hidden>
          <polygon
            points="7,1 13,7 7,13 1,7"
            fill="#1c3238"
            stroke={KIND_COLOR.site}
          />
        </svg>
        Site
      </li>
      <li className="flex items-center gap-1.5">
        <svg width="14" height="14" aria-hidden>
          <circle
            cx="7"
            cy="7"
            r="6"
            fill="#1a1610"
            stroke={KIND_COLOR.external}
            strokeDasharray="3 2"
          />
        </svg>
        External
      </li>
      <li className="text-parchment/80">Click a node to edit it.</li>
    </ul>
  );
}

function GraphCanvas() {
  const document = usePackStore((s) => s.document);
  const selectedProcessId = usePackStore((s) => s.selectedProcessId);
  const selectedStockId = usePackStore((s) => s.selectedStockId);
  const selectedSiteId = usePackStore((s) => s.selectedSiteId);
  const selectProcess = usePackStore((s) => s.selectProcess);
  const selectStock = usePackStore((s) => s.selectStock);
  const selectSite = usePackStore((s) => s.selectSite);
  const clearSelection = usePackStore((s) => s.clearSelection);
  const { fitView } = useReactFlow();
  const [nodes, setNodes] = useState<Node<ChainNodeData>[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [ready, setReady] = useState(false);

  const hasSelection = Boolean(
    selectedProcessId || selectedStockId || selectedSiteId,
  );
  const tintClass = selectedStockId
    ? "inspector-tint-stocks"
    : selectedSiteId
      ? "inspector-tint-sites"
      : selectedProcessId
        ? "inspector-tint-processes"
        : "";

  const topologyKey = useMemo(
    () =>
      JSON.stringify({
        stocks: document.stocks.map((s) => [s.id, s.name]),
        sites: document.sites.map((s) => [s.id, s.name]),
        processes: document.processes.map((p) => [
          p.id,
          p.name,
          p.anySite,
          p.sites,
          p.requiredIn,
          p.optionalIn,
          p.outputs,
        ]),
      }),
    [document],
  );

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    void layoutProcessGraph(buildGraph(document)).then((laid) => {
      if (cancelled) return;
      setNodes(laid.nodes);
      setEdges(laid.edges);
      setReady(true);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() =>
        fitView({ padding: 0.22, duration: reduce ? 0 : 180 }),
      );
    });
    return () => {
      cancelled = true;
    };
    // Topology only: applying a process should not re-fit the chain.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topologyKey, fitView]);

  const shown = useMemo(
    () =>
      nodes.map((n) => ({
        ...n,
        selected:
          n.type === "process"
            ? n.data.entityId === selectedProcessId
            : n.type === "site"
              ? n.data.entityId === selectedSiteId
              : n.data.entityId === selectedStockId,
      })),
    [nodes, selectedProcessId, selectedSiteId, selectedStockId],
  );

  const onNodeClick: NodeMouseHandler<Node<ChainNodeData>> = (_event, node) => {
    const id = node.data.entityId;
    if (node.type === "process") selectProcess(id);
    else if (node.type === "site") selectSite(id);
    else selectStock(id);
  };

  return (
    <div className="flex h-[calc(100dvh-7.25rem)] flex-col md:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Legend />
        <div className="min-h-0 flex-1">
          {!ready && <p className="px-4 text-sm text-iron">Arranging the chain…</p>}
          <ReactFlow
            nodes={shown}
            edges={edges}
            nodeTypes={chainNodeTypes}
            onNodeClick={onNodeClick}
            onPaneClick={() => clearSelection()}
            className="chain-flow"
            nodesConnectable={false}
            elementsSelectable
            proOptions={{ hideAttribution: true }}
            minZoom={0.3}
            maxZoom={1.6}
          >
            <Background color="#3d342a" gap={22} />
            <Controls position="top-left" />
          </ReactFlow>
        </div>
      </div>
      <aside
        className={`graph-sheet ${tintClass} ${hasSelection ? "is-open" : ""}`}
        aria-hidden={!hasSelection}
      >
        <EntityInspector onClose={clearSelection} />
      </aside>
    </div>
  );
}

export function GraphPanel() {
  return (
    <ReactFlowProvider>
      <GraphCanvas />
    </ReactFlowProvider>
  );
}
