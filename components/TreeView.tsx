"use client";

import { createContext, useContext, useEffect, useMemo } from "react";
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useStoreApi,
  type EdgeTypes,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  NODE_HEIGHT,
  NODE_WIDTH,
  pairKey,
  type HeritageEdge as HeritageEdgeType,
  type PersonNode,
  type TreeLayout,
  type UnionNode,
} from "@/lib/layout";
import HeritageEdge from "./HeritageEdge";
import { genderStyle, HEAD_HINT, HeadTag } from "./person-style";

export interface Highlight {
  nodeIds: Set<string>;
  edgeIds: Set<string>;
  /** Set when the highlight is one head's family. */
  headId?: string;
  /** Set when the highlight is a searched person's close family. */
  focusId?: string;
  /** Ordered node ids from Person A to Person B when tracing a relationship path. */
  path?: string[];
}

/** Opens or folds away the family of someone who married in. */
const ToggleInLaws = createContext<(id: string) => void>(() => {});
/** Expands or collapses a head's immediate family in Heads-only mode. */
const ToggleHead = createContext<(id: string) => void>(() => {});
const SelectedPerson = createContext<string | undefined>(undefined);

// Zero-size, invisible handles so lines meet exactly at the card edge or union point.
const hiddenHandle = { opacity: 0, pointerEvents: "none" as const, width: 0, height: 0, minWidth: 0, minHeight: 0, border: 0 };

function PersonCard({ data }: NodeProps<PersonNode>) {
  const { person, isHead, inLaws, headToggle, state = "normal", pathIndex, pathTotal } = data;
  const { border, tint, stripe } = genderStyle[person.gender];
  const toggleInLaws = useContext(ToggleInLaws);
  const toggleHead = useContext(ToggleHead);
  const selectedId = useContext(SelectedPerson);
  const isSelected = selectedId === person.id;
  const isEndpoint = pathIndex !== undefined && pathTotal !== undefined && (pathIndex === 0 || pathIndex === pathTotal - 1);

  const showHeadToggle = headToggle && (headToggle.expanded || headToggle.hiddenCount > 0);
  const showInLaws = !showHeadToggle && inLaws;

  return (
    <div
      style={{ width: NODE_WIDTH, height: NODE_HEIGHT }}
      title={isHead ? HEAD_HINT : undefined}
      className={`vansh-card-enter relative flex cursor-pointer flex-col justify-center overflow-hidden rounded-xl border px-3 pl-3.5 text-left shadow-[0_2px_8px_-2px_rgba(31,26,23,0.08)] transition-all ${border} ${
        state === "highlight"
          ? "bg-amber-50 ring-3 ring-amber-500"
          : isSelected
            ? `${tint} ring-2 ring-[#8C3B2B]`
            : tint
      } ${state === "dim" ? "opacity-25" : "hover:shadow-[0_4px_12px_-2px_rgba(31,26,23,0.14)]"}`}
    >
      {/* Left heritage accent stripe */}
      <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${stripe}`} />

      <Handle type="target" position={Position.Top} id="t" style={hiddenHandle} isConnectable={false} />
      <Handle type="source" position={Position.Top} id="ts" style={hiddenHandle} isConnectable={false} />
      <Handle type="target" position={Position.Left} id="l" style={hiddenHandle} isConnectable={false} />
      <Handle type="source" position={Position.Right} id="r" style={hiddenHandle} isConnectable={false} />
      <Handle type="source" position={Position.Bottom} id="b" style={hiddenHandle} isConnectable={false} />

      <div className="flex items-center justify-between gap-1.5">
        <span className="truncate text-sm font-semibold text-[#1F1A17]">{person.name}</span>
        <div className="flex shrink-0 items-center gap-1">
          {pathIndex !== undefined && (
            <span
              className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none ${
                isEndpoint ? "bg-[#8C3B2B] text-white" : "bg-amber-500/20 text-amber-900"
              }`}
            >
              {pathIndex === 0 ? "A" : pathIndex === (pathTotal ?? 0) - 1 ? "B" : pathIndex}
            </span>
          )}
          {isHead && <HeadTag />}
        </div>
      </div>

      {(person.nickname || person.birthYear !== undefined || showHeadToggle || showInLaws) && (
        <div className="mt-1 flex items-center justify-between gap-1.5">
          <div className="min-w-0 truncate text-xs text-[#6B5E52] tabular-nums">
            {person.nickname && <span className="italic">&ldquo;{person.nickname}&rdquo;</span>}
            {person.nickname && person.birthYear !== undefined && " · "}
            {person.birthYear !== undefined && `b. ${person.birthYear}`}
          </div>
          {showHeadToggle && (
            <button
              type="button"
              className={`nodrag nopan shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none transition-colors ${
                headToggle.expanded
                  ? "border-[#8C3B2B]/40 bg-[#8C3B2B]/10 text-[#8C3B2B] hover:bg-[#8C3B2B]/20"
                  : "border-[#2D6A62]/35 bg-[#FFFDF9] text-[#22524B] hover:bg-[#E2EFEA]"
              }`}
              title={
                headToggle.expanded
                  ? `Collapse ${person.name}'s family`
                  : `Expand ${person.name}'s family (${headToggle.hiddenCount} more)`
              }
              aria-expanded={headToggle.expanded}
              onClick={(event) => {
                event.stopPropagation();
                toggleHead(person.id);
              }}
            >
              {headToggle.expanded ? "− Hide" : `+${headToggle.hiddenCount} family`}
            </button>
          )}
          {showInLaws && (
            <button
              type="button"
              className={`nodrag nopan shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none transition-colors ${
                inLaws.open
                  ? "border-[#8C3B2B]/40 bg-[#8C3B2B]/10 text-[#8C3B2B] hover:bg-[#8C3B2B]/20"
                  : "border-[#D8CFC0] bg-[#FFFDF9] text-[#4A4036] hover:bg-[#F3EDE2]"
              }`}
              title={inLaws.open ? `Fold away ${person.name}'s family` : `Show ${person.name}'s family (${inLaws.count} more)`}
              aria-expanded={inLaws.open}
              onClick={(event) => {
                event.stopPropagation();
                toggleInLaws(person.id);
              }}
            >
              {inLaws.open ? "− in-laws" : `+${inLaws.count} in-laws`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function UnionPoint({ data }: NodeProps<UnionNode>) {
  const highlighted = data?.highlighted;
  return (
    <div style={{ width: 2, height: 2 }} className="relative">
      <Handle type="target" position={Position.Left} id="l" style={hiddenHandle} isConnectable={false} />
      <Handle type="source" position={Position.Right} id="r" style={hiddenHandle} isConnectable={false} />
      <Handle type="source" position={Position.Bottom} id="b" style={hiddenHandle} isConnectable={false} />
      <span
        aria-hidden
        className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all ${
          highlighted
            ? "h-2.5 w-2.5 bg-amber-500 ring-4 ring-amber-400/35"
            : "h-2 w-2 border border-[#FFFDF9] bg-[#C4B8A5]"
        }`}
      />
    </div>
  );
}

const nodeTypes: NodeTypes = { person: PersonCard, union: UnionPoint };
const edgeTypes: EdgeTypes = { heritage: HeritageEdge };

interface Props {
  layout: TreeLayout;
  highlight: Highlight | null;
  selectedId?: string;
  onSelect: (id: string) => void;
  /** When true, initial load & fit-all prioritize fitting the entire tree onto one screen. */
  fitScreen?: boolean;
  /** Incremented by parent when the tree should smoothly refit onto one screen. */
  fitTrigger?: number;
  /** People who married in and have a family to show or fold away. */
  inLaws: Map<string, { count: number; open: boolean }>;
  onToggleInLaws: (id: string) => void;
  /** Head expand/collapse state in Heads-only mode. */
  headToggles?: Map<string, { hiddenCount: number; expanded: boolean }>;
  onToggleHead?: (id: string) => void;
}

const MIN_READABLE_ZOOM = 0.6;
// Off-screen cards are not rendered (onlyRenderVisibleElements), so they have no measured
// size and fitView would skip them. This makes it use their declared size instead.
const FIT_ALL = { includeHiddenNodes: true };

function Flow({
  layout,
  highlight,
  selectedId,
  onSelect,
  fitScreen = false,
  fitTrigger = 0,
  inLaws,
  headToggles,
}: Omit<Props, "onToggleInLaws" | "onToggleHead">) {
  const { fitView, setViewport } = useReactFlow();
  const store = useStoreApi();

  const { pathOrder, edgeDirection, highlightedUnions } = useMemo(() => {
    const pathOrder = new Map<string, number>();
    const edgeDirection = new Map<string, { hop: number; reverse: boolean }>();
    const highlightedUnions = new Set<string>();

    if (highlight) {
      const edgeById = new Map(layout.edges.map((e) => [e.id, e]));
      for (const edge of layout.edges) {
        if (highlight.edgeIds.has(edge.id)) {
          if (edge.source.startsWith("u:")) highlightedUnions.add(edge.source);
          if (edge.target.startsWith("u:")) highlightedUnions.add(edge.target);
        }
      }
      if (highlight.path) {
        highlight.path.forEach((id, idx) => pathOrder.set(id, idx));
        for (let i = 0; i < highlight.path.length - 1; i++) {
          const a = highlight.path[i];
          const b = highlight.path[i + 1];
          for (const edgeId of layout.linkEdges.get(pairKey(a, b)) ?? []) {
            const edge = edgeById.get(edgeId);
            if (!edge) continue;
            edgeDirection.set(edgeId, {
              hop: i,
              reverse: edge.source === b || edge.target === a,
            });
          }
        }
      }
    }
    return { pathOrder, edgeDirection, highlightedUnions };
  }, [layout, highlight]);

  const nodes = useMemo(
    () =>
      layout.nodes.map((node) => {
        if (node.type === "union") {
          return highlightedUnions.has(node.id) ? { ...node, data: { highlighted: true } } : node;
        }
        const state = highlight ? (highlight.nodeIds.has(node.id) ? ("highlight" as const) : ("dim" as const)) : undefined;
        const pathIndex = pathOrder.get(node.id);
        const pathTotal = highlight?.path?.length;
        const headToggle = headToggles?.get(node.id);
        return state || inLaws.has(node.id) || headToggle || pathIndex !== undefined
          ? { ...node, data: { ...node.data, state, inLaws: inLaws.get(node.id), headToggle, pathIndex, pathTotal } }
          : node;
      }),
    [layout, highlight, inLaws, headToggles, pathOrder, highlightedUnions],
  );

  const edges = useMemo<HeritageEdgeType[]>(
    () =>
      highlight
        ? layout.edges.map((edge) => {
            const isHighlighted = highlight.edgeIds.has(edge.id);
            const dir = edgeDirection.get(edge.id);
            return {
              ...edge,
              zIndex: isHighlighted ? 2 : 0,
              data: {
                ...edge.data!,
                highlighted: isHighlighted,
                dim: !isHighlighted,
                directed: Boolean(highlight.path),
                hop: dir?.hop ?? 0,
                reverse: dir?.reverse ?? false,
              },
            };
          })
        : layout.edges,
    [layout, highlight, edgeDirection],
  );

  // Bring the highlighted people into view (after the panel has resized the canvas). Only
  // when they change, not when a family is opened or folded while they are highlighted.
  const highlighted = highlight?.nodeIds;
  useEffect(() => {
    if (!highlighted) return;
    const timer = setTimeout(() => {
      fitView({ ...FIT_ALL, nodes: [...highlighted].map((id) => ({ id })), padding: 0.22, duration: 400, maxZoom: 1.15 });
    }, 50);
    return () => clearTimeout(timer);
  }, [highlighted, fitView]);

  // Smoothly pan to a newly inspected person when no multi-node highlight is taking priority.
  useEffect(() => {
    if (!selectedId || highlighted) return;
    const timer = setTimeout(() => {
      fitView({ ...FIT_ALL, nodes: [{ id: selectedId }], padding: 0.45, duration: 350, maxZoom: 1.05 });
    }, 50);
    return () => clearTimeout(timer);
  }, [selectedId, highlighted, fitView]);

  // Refit the entire visible tree on one screen when requested (e.g. Collapse all or Fit screen).
  useEffect(() => {
    if (fitTrigger === 0) return;
    const timer = setTimeout(() => {
      fitView({ ...FIT_ALL, padding: 0.08, duration: 400, maxZoom: 1 });
    }, 50);
    return () => clearTimeout(timer);
  }, [fitTrigger, fitView]);

  // Opening view: fit everything on one screen in Heads-only overview (or when it fits at a
  // readable zoom); otherwise show the oldest generation at a readable zoom.
  function showStart() {
    const people = layout.nodes.filter((n) => n.type === "person");
    if (people.length === 0) return;
    if (fitScreen) {
      fitView({ ...FIT_ALL, maxZoom: 1, padding: 0.08 });
      return;
    }
    const { width, height } = store.getState();
    const xs = people.map((n) => n.position.x);
    const ys = people.map((n) => n.position.y);
    const minY = Math.min(...ys);
    const fitZoom = Math.min(
      width / (Math.max(...xs) - Math.min(...xs) + NODE_WIDTH + 80),
      height / (Math.max(...ys) - minY + NODE_HEIGHT + 80),
    );
    if (fitZoom >= MIN_READABLE_ZOOM) {
      fitView({ ...FIT_ALL, maxZoom: 1, padding: 0.1 });
      return;
    }
    const top = people.filter((n) => n.position.y < minY + 1).map((n) => n.position.x);
    const centerX = (Math.min(...top) + Math.max(...top) + NODE_WIDTH) / 2;
    const zoom = 0.8;
    setViewport({ x: width / 2 - centerX * zoom, y: 72 - minY * zoom, zoom });
  }

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodeClick={(_, node) => node.type === "person" && onSelect(node.id)}
      onInit={showStart}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      onlyRenderVisibleElements
      minZoom={0.02}
      maxZoom={2}
    >
      <Background color="#D8CFC2" gap={22} size={1.4} />
      <Controls
        position="bottom-right"
        showInteractive={false}
        fitViewOptions={{ ...FIT_ALL, padding: 0.08 }}
      />
      <MiniMap
        position="bottom-left"
        className="hidden md:block"
        pannable
        zoomable
        maskColor="rgba(250, 247, 242, 0.72)"
        nodeColor={(node) => {
          if (node.type !== "person") return "transparent";
          const data = node.data as PersonNode["data"];
          if (data.state === "highlight") return "#D97706";
          return data.person.gender === "male" ? "#2D6A62" : "#9E4770";
        }}
      />
    </ReactFlow>
  );
}

export default function TreeView({ onToggleInLaws, onToggleHead, selectedId, ...props }: Props) {
  return (
    <ReactFlowProvider>
      <ToggleInLaws.Provider value={onToggleInLaws}>
        <ToggleHead.Provider value={onToggleHead ?? (() => {})}>
          <SelectedPerson.Provider value={selectedId}>
            <Flow {...props} selectedId={selectedId} />
          </SelectedPerson.Provider>
        </ToggleHead.Provider>
      </ToggleInLaws.Provider>
    </ReactFlowProvider>
  );
}
