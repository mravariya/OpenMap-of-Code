import type {
  ClassEntity,
  FileInfo,
  FunctionEntity,
  GraphEdge,
  GraphNode,
  ProjectAnalysis,
  VariableEntity,
} from "@openmap/shared";
import dagre from "@dagrejs/dagre";
import {
  Background,
  Controls,
  type Edge,
  MiniMap,
  type Node,
  Panel,
  ReactFlow,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from "@xyflow/react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type Dispatch,
  type MouseEvent,
  type SetStateAction,
} from "react";
import { useProjectStore } from "../store/useProjectStore.js";
import "@xyflow/react/dist/style.css";

const MAX_NODES = 450;
const MAX_EDGES = 900;

const colForType: Record<string, number> = {
  folder: 0,
  file: 1,
  module: 1,
  class: 2,
  function: 3,
  variable: 4,
};

function pickPath(
  n: GraphNode,
): { path: string; start?: number; end?: number } | null {
  const d = n.data;
  if (!d) {
    return null;
  }
  if ("path" in d && typeof (d as FileInfo).path === "string") {
    return { path: (d as FileInfo).path };
  }
  if ("location" in d) {
    const loc = (d as FunctionEntity | ClassEntity | VariableEntity).location;
    if (loc) {
      return { path: loc.file, start: loc.startLine, end: loc.endLine };
    }
  }
  return null;
}

function buildElements(graph: ProjectAnalysis["graph"]): { nodes: Node[]; edges: Edge[] } {
  const raw = [...graph.nodes];
  const typeRank = (t: string) => colForType[t] ?? 5;
  raw.sort((a, b) => typeRank(a.type) - typeRank(b.type) || a.label.localeCompare(b.label));
  const take = raw.slice(0, MAX_NODES);
  const idSet = new Set(take.map((n) => n.id));

  const rowByCol: Record<number, number> = {};
  const nodes: Node[] = take.map((n) => {
    const col = colForType[n.type] ?? 2;
    const row = rowByCol[col] ?? 0;
    rowByCol[col] = row + 1;
    return {
      id: n.id,
      position: { x: col * 240, y: row * 52 },
      data: {
        label: n.label,
        nodeType: n.type,
        raw: n,
      },
      style: {
        fontSize: 10,
        padding: 6,
        borderRadius: 4,
        border: "1px solid var(--vsc-extension-tile-border, #474747)",
        background:
          n.type === "function"
            ? "rgba(14, 99, 156, 0.35)"
            : n.type === "class"
              ? "rgba(120, 80, 180, 0.25)"
              : n.type === "file"
                ? "var(--vsc-extension-tile-bg, #2d2d2d)"
                : "var(--vsc-editor-bg, #1e1e1e)",
        color: "var(--vsc-fg, #ccc)",
        maxWidth: 200,
      },
    };
  });

  const edges: Edge[] = graph.edges
    .filter((e) => idSet.has(e.source) && idSet.has(e.target))
    .slice(0, MAX_EDGES)
    .map((e: GraphEdge) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: e.type,
      animated: e.type === "calls",
      style: { stroke: e.type === "calls" ? "var(--vsc-accent, #3794ff)" : "var(--vsc-muted, #858585)", strokeWidth: 1 },
      labelStyle: { fontSize: 8, fill: "var(--vsc-muted, #858585)" },
    }));

  return { nodes, edges };
}

const NODE_W = 200;
const NODE_H = 36;

function layoutDagre(nodes: Node[], edges: Edge[], rankdir: "TB" | "LR"): Node[] {
  const g = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir, nodesep: 36, ranksep: 52, marginx: 20, marginy: 20 });
  for (const n of nodes) {
    g.setNode(n.id, { width: NODE_W, height: NODE_H });
  }
  for (const e of edges) {
    if (e.source !== e.target && g.hasNode(e.source) && g.hasNode(e.target)) {
      g.setEdge(e.source, e.target);
    }
  }
  dagre.layout(g);
  return nodes.map((n) => {
    const p = g.node(n.id);
    if (!p) {
      return n;
    }
    return {
      ...n,
      position: { x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 },
    };
  });
}

function layoutRadialMindmap(nodes: Node[], edges: Edge[]): Node[] {
  if (nodes.length === 0) {
    return nodes;
  }
  const adj = new Map<string, string[]>();
  const indeg = new Map<string, number>();
  for (const n of nodes) {
    indeg.set(n.id, 0);
  }
  for (const e of edges) {
    if (!adj.has(e.source)) {
      adj.set(e.source, []);
    }
    adj.get(e.source)!.push(e.target);
    indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
  }
  const root = nodes.find((n) => (indeg.get(n.id) ?? 0) === 0)?.id ?? nodes[0]!.id;
  const pos = new Map<string, { x: number; y: number }>();
  pos.set(root, { x: 0, y: 0 });
  let frontier: string[] = [root];
  const seen = new Set<string>([root]);
  let ring = 1;
  const RADIUS_STEP = 220;
  while (frontier.length && ring < 10) {
    const nextFrontier: string[] = [];
    const children: string[] = [];
    for (const id of frontier) {
      for (const t of adj.get(id) ?? []) {
        if (!seen.has(t)) {
          seen.add(t);
          children.push(t);
          nextFrontier.push(t);
        }
      }
    }
    if (children.length === 0) {
      break;
    }
    const step = (2 * Math.PI) / children.length;
    children.forEach((cid, i) => {
      const ang = i * step - Math.PI / 2;
      pos.set(cid, {
        x: Math.cos(ang) * RADIUS_STEP * ring,
        y: Math.sin(ang) * RADIUS_STEP * ring,
      });
    });
    frontier = nextFrontier;
    ring++;
  }
  let orphanY = 0;
  for (const n of nodes) {
    if (!pos.has(n.id)) {
      pos.set(n.id, { x: RADIUS_STEP * 3, y: orphanY });
      orphanY += NODE_H + 12;
    }
  }
  return nodes.map((n) => ({ ...n, position: pos.get(n.id) ?? n.position }));
}

type Props = {
  analysis: ProjectAnalysis;
};

function GraphToolbar({
  analysis,
  setNodes,
}: {
  analysis: ProjectAnalysis;
  setNodes: Dispatch<SetStateAction<Node[]>>;
}) {
  const { fitView } = useReactFlow();
  const snapshot = useRef(buildElements(analysis.graph));

  useEffect(() => {
    snapshot.current = buildElements(analysis.graph);
  }, [analysis.graph]);

  const apply = useCallback(
    (fn: (nodes: Node[], edges: Edge[]) => Node[]) => {
      const { nodes: n, edges: e } = snapshot.current;
      setNodes(fn(n, e));
      requestAnimationFrame(() => fitView({ padding: 0.15, duration: 200 }));
    },
    [fitView, setNodes],
  );

  return (
    <Panel position="top-left" className="m-2 flex flex-wrap gap-1 rounded border border-vsc-border bg-vsc-sideBar p-1.5 shadow-md">
      <span className="w-full text-[9px] font-medium uppercase tracking-wide text-vsc-muted">Map layout</span>
      <button
        type="button"
        className="rounded bg-vsc-input px-2 py-1 text-[10px] text-vsc-fg hover:opacity-90"
        onClick={() => {
          snapshot.current = buildElements(analysis.graph);
          setNodes(snapshot.current.nodes);
          requestAnimationFrame(() => fitView({ padding: 0.15, duration: 200 }));
        }}
      >
        Grid
      </button>
      <button
        type="button"
        className="rounded bg-vsc-input px-2 py-1 text-[10px] text-vsc-fg hover:opacity-90"
        onClick={() => apply((n, e) => layoutDagre(n, e, "TB"))}
      >
        Tree ↓
      </button>
      <button
        type="button"
        className="rounded bg-vsc-input px-2 py-1 text-[10px] text-vsc-fg hover:opacity-90"
        onClick={() => apply((n, e) => layoutDagre(n, e, "LR"))}
      >
        Tree →
      </button>
      <button
        type="button"
        className="rounded bg-vsc-input px-2 py-1 text-[10px] text-vsc-fg hover:opacity-90"
        onClick={() => apply((n, e) => layoutRadialMindmap(n, e))}
      >
        Radial
      </button>
    </Panel>
  );
}

export function GraphFlowCanvas({ analysis }: Props) {
  const openCodeViewer = useProjectStore((s) => s.openCodeViewer);
  const selectEntity = useProjectStore((s) => s.selectEntity);

  const { nodes: initialNodes, edges: initialEdges } = useMemo(
    () => buildElements(analysis.graph),
    [analysis.graph],
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    const { nodes: n, edges: e } = buildElements(analysis.graph);
    setNodes(n);
    setEdges(e);
  }, [analysis, setEdges, setNodes]);

  const onNodeClick = useCallback(
    (_: MouseEvent, node: Node) => {
      const raw = node.data?.raw as GraphNode | undefined;
      if (!raw) {
        return;
      }
      const loc = pickPath(raw);
      if (loc) {
        openCodeViewer(loc.path, loc.start, loc.end);
      }
      const ent = raw.data;
      if (raw.type === "function" && ent && "id" in ent) {
        selectEntity({ kind: "function", id: (ent as FunctionEntity).id });
      } else if (raw.type === "class" && ent && "id" in ent) {
        selectEntity({ kind: "class", id: (ent as ClassEntity).id });
      } else if (raw.type === "variable" && ent && "id" in ent) {
        selectEntity({ kind: "variable", id: (ent as VariableEntity).id });
      } else if (raw.type === "file" && ent && "id" in ent) {
        selectEntity({ kind: "file", id: (ent as FileInfo).id });
      }
    },
    [openCodeViewer, selectEntity],
  );

  return (
    <div className="relative h-full min-h-[420px] w-full bg-vsc-editor">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        fitView
        minZoom={0.04}
        maxZoom={2.25}
        nodesDraggable
        panOnScroll
        zoomOnScroll
        proOptions={{ hideAttribution: true }}
      >
        <GraphToolbar analysis={analysis} setNodes={setNodes} />
        <Background gap={14} color="var(--vsc-border, #333)" />
        <Controls className="!border-vsc-border !bg-vsc-sideBar" />
        <MiniMap
          className="!border-vsc-border !bg-vsc-sideBar"
          maskColor="rgba(30,30,30,0.75)"
          nodeColor={() => "var(--vsc-accent, #3794ff)"}
        />
      </ReactFlow>
      {analysis.graph.nodes.length > MAX_NODES ? (
        <p className="absolute bottom-2 left-2 rounded border border-vsc-border bg-vsc-sideBar px-2 py-1 text-[10px] text-vsc-muted">
          Showing first {MAX_NODES} of {analysis.graph.nodes.length} nodes for performance.
        </p>
      ) : null}
    </div>
  );
}
