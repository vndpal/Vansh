// Turns the people list into React Flow nodes and edges laid out top-down with dagre.
// Spouses are grouped into one dagre node so they always sit side by side, brothers and
// sisters are kept in birth order (eldest on the left), and parent-child bus lanes are
// interval-colored to avoid overlapping horizontal tracks and crossing ambiguity.
import dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";
import { assignBusLanes, buildRoutedPaths, type RoutableEdge } from "./edge-routing";
import type { HeadBridge } from "./heads-view";
import { buildIndex, byBirthYear, isFamilyHead } from "./tree";
import type { Person } from "./types";

export const NODE_WIDTH = 192;
export const NODE_HEIGHT = 68;
const SPOUSE_GAP = 34;
const EDGE_STYLE = { stroke: "#C4B8A5", strokeWidth: 1.75 };

export type NodeState = "normal" | "highlight" | "dim";
export type PersonNode = Node<
  {
    person: Person;
    isHead: boolean;
    state?: NodeState;
    /** 0-based order when part of a traced relationship path. */
    pathIndex?: number;
    pathTotal?: number;
    /** Set on someone who married in and whose own family can be shown or folded away. */
    inLaws?: { count: number; open: boolean };
    /** Set in Heads-only mode for expanding/collapsing a head's immediate family. */
    headToggle?: { hiddenCount: number; expanded: boolean };
  },
  "person"
>;
export type UnionNode = Node<{ highlighted?: boolean }, "union">;

export interface HeritageEdgeData extends Record<string, unknown> {
  d: string;
  reverseD: string;
  hasBridge?: boolean;
  /** True when the edge is part of an active highlight or relationship path. */
  highlighted?: boolean;
  /** True when unrelated edges should dim. */
  dim?: boolean;
  /** Hop order (0..N-1) along a relationship path for sequential pulse animation. */
  hop?: number;
  /** True when the relationship path traverses this edge from target -> source. */
  reverse?: boolean;
  /** True when tracing a directed relationship path (enables traveling pulse bead). */
  directed?: boolean;
}

export type HeritageEdge = Edge<HeritageEdgeData, "heritage">;

export interface TreeLayout {
  nodes: Array<PersonNode | UnionNode>;
  edges: HeritageEdge[];
  /** Edge ids that draw the link between two people, keyed by pairKey. */
  linkEdges: Map<string, string[]>;
}

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function spouseGroups(people: Person[], byId: Map<string, Person>, spouses: Map<string, Set<string>>): string[][] {
  const seen = new Set<string>();
  const groups: string[][] = [];
  for (const p of people) {
    if (seen.has(p.id)) continue;
    const group: string[] = [];
    const stack = [p.id];
    seen.add(p.id);
    while (stack.length) {
      const id = stack.pop()!;
      group.push(id);
      for (const s of spouses.get(id) ?? []) {
        if (!seen.has(s)) {
          seen.add(s);
          stack.push(s);
        }
      }
    }
    if (group.length === 2) {
      // Husband on the left by convention.
      if (byId.get(group[0])!.gender === "female") group.reverse();
      groups.push(group);
    } else if (group.length > 2) {
      // Walk from the eldest of those with the fewest spouses, visiting spouses oldest
      // first, so remarriage chains stay in order.
      const order: string[] = [];
      const oldestFirst = (ids: Iterable<string>) => [...ids].map((id) => byId.get(id)!).sort(byBirthYear);
      const visit = (id: string) => {
        order.push(id);
        for (const s of oldestFirst(spouses.get(id)!)) if (!order.includes(s.id)) visit(s.id);
      };
      const fewest = Math.min(...group.map((id) => spouses.get(id)!.size));
      visit(oldestFirst(group.filter((id) => spouses.get(id)!.size === fewest))[0].id);
      groups.push(order);
    } else {
      groups.push(group);
    }
  }
  return groups;
}

/**
 * Dagre order constraints that keep each couple's children eldest-on-the-left. With
 * several wives, each wife's children stay together under her. A constraint that
 * would contradict an earlier one (possible when two families intermarry) is skipped.
 */
function siblingConstraints(
  people: Person[],
  groups: string[][],
  groupOf: Map<string, number>,
  parentsOf: (p: Person) => string[],
): Array<{ left: string; right: string }> {
  // Parent group -> its children, with where they hang from (average parent position).
  const families = new Map<number, Array<{ group: number; slot: number; person: Person }>>();
  for (const child of people) {
    const positions = new Map<number, number[]>();
    for (const parentId of parentsOf(child)) {
      const g = groupOf.get(parentId)!;
      if (g === groupOf.get(child.id)) continue;
      positions.set(g, [...(positions.get(g) ?? []), groups[g].indexOf(parentId)]);
    }
    for (const [g, at] of positions) {
      const kids = families.get(g) ?? [];
      kids.push({ group: groupOf.get(child.id)!, slot: at.reduce((a, b) => a + b) / at.length, person: child });
      families.set(g, kids);
    }
  }

  // Group -> groups it must sit left of. `reaches` follows those links transitively.
  const after = new Map<string, Set<string>>();
  const reaches = (from: string, to: string) => {
    const stack = [from];
    const seen = new Set(stack);
    while (stack.length) {
      const id = stack.pop()!;
      if (id === to) return true;
      for (const next of after.get(id) ?? []) {
        if (!seen.has(next)) {
          seen.add(next);
          stack.push(next);
        }
      }
    }
    return false;
  };

  const constraints: Array<{ left: string; right: string }> = [];
  for (const kids of families.values()) {
    kids.sort((a, b) => a.slot - b.slot || byBirthYear(a.person, b.person));
    for (let i = 1; i < kids.length; i++) {
      const left = `g${kids[i - 1].group}`;
      const right = `g${kids[i].group}`;
      if (reaches(right, left)) continue;
      after.set(left, (after.get(left) ?? new Set()).add(right));
      constraints.push({ left, right });
    }
  }
  return constraints;
}

export interface LayoutOptions {
  bridges?: HeadBridge[];
  compact?: boolean;
}

export function layoutTree(people: Person[], options?: LayoutOptions): TreeLayout {
  const index = buildIndex(people);
  const { byId } = index;
  const spouses = new Map<string, Set<string>>();
  for (const p of people) {
    for (const s of p.spouseIds) {
      if (s === p.id || !byId.has(s)) continue;
      if (!spouses.has(p.id)) spouses.set(p.id, new Set());
      if (!spouses.has(s)) spouses.set(s, new Set());
      spouses.get(p.id)!.add(s);
      spouses.get(s)!.add(p.id);
    }
  }
  const parentsOf = (p: Person) => [p.fatherId, p.motherId].filter((id): id is string => !!id && byId.has(id));

  const groups = spouseGroups(people, byId, spouses);
  const groupOf = new Map<string, number>();
  groups.forEach((ids, i) => ids.forEach((id) => groupOf.set(id, i)));

  const graph = new dagre.graphlib.Graph();
  graph.setGraph({
    rankdir: "TB",
    nodesep: options?.compact ? 26 : 48,
    ranksep: options?.compact ? 84 : 116,
    marginx: 24,
    marginy: 24,
  });
  graph.setDefaultEdgeLabel(() => ({}));
  groups.forEach((ids, i) => {
    graph.setNode(`g${i}`, { width: ids.length * NODE_WIDTH + (ids.length - 1) * SPOUSE_GAP, height: NODE_HEIGHT });
  });
  for (const p of people) {
    for (const parentId of parentsOf(p)) {
      const from = groupOf.get(parentId)!;
      const to = groupOf.get(p.id)!;
      if (from !== to) graph.setEdge(`g${from}`, `g${to}`);
    }
  }
  for (const b of options?.bridges ?? []) {
    if (!byId.has(b.parentId) || !byId.has(b.childId)) continue;
    const from = groupOf.get(b.parentId)!;
    const to = groupOf.get(b.childId)!;
    if (from !== to) graph.setEdge(`g${from}`, `g${to}`);
  }
  dagre.layout(graph, { constraints: siblingConstraints(people, groups, groupOf, parentsOf) });

  const nodes: TreeLayout["nodes"] = [];
  const position = new Map<string, { x: number; y: number }>();
  groups.forEach((ids, i) => {
    const { x, y, width } = graph.node(`g${i}`);
    ids.forEach((id, j) => {
      const pos = { x: x - width / 2 + j * (NODE_WIDTH + SPOUSE_GAP), y: y - NODE_HEIGHT / 2 };
      position.set(id, pos);
      nodes.push({
        id,
        type: "person",
        position: pos,
        data: { person: byId.get(id)!, isHead: isFamilyHead(index, id) },
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
      });
    });
  });

  const linkEdges = new Map<string, string[]>();
  const unions = new Map<string, { id: string; left: string; pos: { x: number; y: number } }>();
  const edgeSpecs: Array<{
    id: string;
    source: string;
    sourceHandle: string;
    target: string;
    targetHandle: string;
    dashed?: boolean;
    routable: RoutableEdge;
  }> = [];

  // Spouse lines. Neighbours get a small "union" point in the gap that their children hang from.
  for (const ids of groups) {
    let arcIndex = 0;
    ids.forEach((a, j) => {
      for (const b of spouses.get(a) ?? []) {
        const k = ids.indexOf(b);
        if (k <= j) continue;
        const pa = position.get(a)!;
        const pb = position.get(b)!;
        if (k === j + 1) {
          const u = `u:${a}:${b}`;
          const uPos = { x: pa.x + NODE_WIDTH + SPOUSE_GAP / 2 - 1, y: pa.y + NODE_HEIGHT / 2 - 1 };
          nodes.push({
            id: u,
            type: "union",
            position: uPos,
            data: {},
            width: 2,
            height: 2,
            selectable: false,
            focusable: false,
          });
          edgeSpecs.push({
            id: `${u}:a`,
            source: a,
            sourceHandle: "r",
            target: u,
            targetHandle: "l",
            routable: {
              id: `${u}:a`,
              groupKey: u,
              sx: pa.x + NODE_WIDTH,
              sy: pa.y + NODE_HEIGHT / 2,
              tx: uPos.x,
              ty: uPos.y + 1,
            },
          });
          edgeSpecs.push({
            id: `${u}:b`,
            source: u,
            sourceHandle: "r",
            target: b,
            targetHandle: "l",
            routable: {
              id: `${u}:b`,
              groupKey: u,
              sx: uPos.x + 2,
              sy: uPos.y + 1,
              tx: pb.x,
              ty: pb.y + NODE_HEIGHT / 2,
            },
          });
          unions.set(pairKey(a, b), { id: u, left: a, pos: uPos });
          linkEdges.set(pairKey(a, b), [`${u}:a`, `${u}:b`]);
        } else {
          // Non-adjacent spouses in a 3+ group: arc cleanly above the couple cards.
          const id = `s:${a}:${b}`;
          const arcY = Math.min(pa.y, pb.y) - 22 - arcIndex * 14;
          arcIndex += 1;
          edgeSpecs.push({
            id,
            source: a,
            sourceHandle: "ts",
            target: b,
            targetHandle: "t",
            routable: {
              id,
              groupKey: id,
              sx: pa.x + NODE_WIDTH / 2,
              sy: pa.y,
              tx: pb.x + NODE_WIDTH / 2,
              ty: pb.y,
              busY: arcY,
            },
          });
          linkEdges.set(pairKey(a, b), [id]);
        }
      }
    });
  }

  // Group children by their parent source (union or single parent) so each family gets its
  // own non-overlapping horizontal bus lane inside each generation corridor.
  interface ChildLink {
    child: Person;
    id: string;
    source: string;
    sourceHandle: string;
    groupKey: string;
    sx: number;
    sy: number;
    tx: number;
    ty: number;
    parents: string[];
    unionLeft?: string;
    dashed?: boolean;
  }

  const childLinksBySource = new Map<string, ChildLink[]>();
  for (const child of people) {
    const parents = parentsOf(child);
    if (parents.length === 0) continue;
    const pc = position.get(child.id)!;
    const tx = pc.x + NODE_WIDTH / 2;
    const ty = pc.y;
    const union = parents.length === 2 ? unions.get(pairKey(parents[0], parents[1])) : undefined;

    if (union) {
      const id = `c:${child.id}`;
      const list = childLinksBySource.get(union.id) ?? [];
      list.push({
        child,
        id,
        source: union.id,
        sourceHandle: "b",
        groupKey: union.id,
        sx: union.pos.x + 1,
        sy: union.pos.y + 2,
        tx,
        ty,
        parents,
        unionLeft: union.left,
      });
      childLinksBySource.set(union.id, list);
      for (const parentId of parents) {
        linkEdges.set(pairKey(parentId, child.id), [`${union.id}:${parentId === union.left ? "a" : "b"}`, id]);
      }
    } else {
      for (const parentId of parents) {
        const pp = position.get(parentId)!;
        const id = `p:${parentId}:${child.id}`;
        const list = childLinksBySource.get(parentId) ?? [];
        list.push({
          child,
          id,
          source: parentId,
          sourceHandle: "b",
          groupKey: `p:${parentId}`,
          sx: pp.x + NODE_WIDTH / 2,
          sy: pp.y + NODE_HEIGHT,
          tx,
          ty,
          parents,
        });
        childLinksBySource.set(parentId, list);
        linkEdges.set(pairKey(parentId, child.id), [id]);
      }
    }
  }

  for (const b of options?.bridges ?? []) {
    const parent = byId.get(b.parentId);
    const child = byId.get(b.childId);
    if (!parent || !child) continue;
    const pp = position.get(parent.id)!;
    const pc = position.get(child.id)!;
    const id = `b:${parent.id}:${child.id}`;
    const list = childLinksBySource.get(parent.id) ?? [];
    list.push({
      child,
      id,
      source: parent.id,
      sourceHandle: "b",
      groupKey: `p:${parent.id}`,
      sx: pp.x + NODE_WIDTH / 2,
      sy: pp.y + NODE_HEIGHT,
      tx: pc.x + NODE_WIDTH / 2,
      ty: pc.y,
      parents: [parent.id],
      dashed: true,
    });
    childLinksBySource.set(parent.id, list);
    linkEdges.set(pairKey(parent.id, child.id), [id]);
  }

  const laneInputs = [...childLinksBySource.entries()].map(([sourceId, links]) => {
    const sx = links[0].sx;
    const sy = links[0].sy;
    const targetY = Math.min(...links.map((l) => l.ty));
    const xs = [sx, ...links.map((l) => l.tx)];
    return { id: sourceId, sourceY: sy, targetY, minX: Math.min(...xs), maxX: Math.max(...xs) };
  });
  const busLanes = assignBusLanes(laneInputs);

  for (const [sourceId, links] of childLinksBySource) {
    const stepPosition = busLanes.get(sourceId) ?? 0.5;
    for (const l of links) {
      const busY = l.sy + (l.ty - l.sy) * stepPosition;
      edgeSpecs.push({
        id: l.id,
        source: l.source,
        sourceHandle: l.sourceHandle,
        target: l.child.id,
        targetHandle: "t",
        dashed: l.dashed,
        routable: {
          id: l.id,
          groupKey: l.groupKey,
          sx: l.sx,
          sy: l.sy,
          tx: l.tx,
          ty: l.ty,
          busY,
        },
      });
    }
  }

  const routed = buildRoutedPaths(edgeSpecs.map((e) => e.routable));
  const edges: HeritageEdge[] = edgeSpecs.map((spec) => {
    const paths = routed.get(spec.id)!;
    return {
      id: spec.id,
      source: spec.source,
      sourceHandle: spec.sourceHandle,
      target: spec.target,
      targetHandle: spec.targetHandle,
      type: "heritage",
      style: spec.dashed ? { stroke: "#B5A692", strokeWidth: 1.5, strokeDasharray: "5 5" } : EDGE_STYLE,
      data: {
        d: paths.d,
        reverseD: paths.reverseD,
        hasBridge: paths.hasBridge,
      },
    };
  });

  return { nodes, edges, linkEdges };
}
