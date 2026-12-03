// Pure orthogonal edge routing, interval-colored bus lanes, and crossing-bridge SVG paths.

export interface Point2D {
  x: number;
  y: number;
}

export interface RoutableEdge {
  id: string;
  /** Group key for edges that intentionally share a trunk/bus (e.g. same union or parent). */
  groupKey: string;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  /** Horizontal bus Y coordinate for stepped edges; omit for straight horizontal lines. */
  busY?: number;
}

export interface RoutedEdgePaths {
  /** Forward SVG path (source -> target). */
  d: string;
  /** Reversed SVG path (target -> source) for upward/reverse relationship animations. */
  reverseD: string;
  /** True if this edge hops over at least one perpendicular line from another branch. */
  hasBridge: boolean;
}

interface SegmentH {
  edgeId: string;
  groupKey: string;
  y: number;
  x1: number;
  x2: number;
}

interface SegmentV {
  edgeId: string;
  groupKey: string;
  x: number;
  y1: number;
  y2: number;
}

/**
 * Assigns non-overlapping `stepPosition` lanes (in [0.24, 0.76]) for parent-to-child groups
 * sharing the same vertical corridor between generations.
 */
export function assignBusLanes(
  groups: Array<{ id: string; sourceY: number; targetY: number; minX: number; maxX: number }>,
): Map<string, number> {
  const corridors = new Map<string, typeof groups>();
  for (const g of groups) {
    const key = `${Math.round(g.sourceY)}|${Math.round(g.targetY)}`;
    const list = corridors.get(key) ?? [];
    list.push(g);
    corridors.set(key, list);
  }

  const result = new Map<string, number>();
  for (const list of corridors.values()) {
    const sorted = [...list].sort((a, b) => a.minX - b.minX || a.maxX - b.maxX);
    const laneEnds: number[] = [];
    const assigned = new Map<string, number>();

    for (const item of sorted) {
      const padMin = item.minX - 18;
      let lane = laneEnds.findIndex((end) => end < padMin);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(item.maxX);
      } else {
        laneEnds[lane] = Math.max(laneEnds[lane], item.maxX);
      }
      assigned.set(item.id, lane);
    }

    const totalLanes = laneEnds.length;
    for (const item of sorted) {
      const lane = assigned.get(item.id)!;
      if (totalLanes <= 1) {
        result.set(item.id, 0.5);
      } else {
        result.set(item.id, 0.26 + (0.48 * lane) / (totalLanes - 1));
      }
    }
  }
  return result;
}

function buildHSegmentWithHops(
  y: number,
  fromX: number,
  toX: number,
  bridges: number[],
  bridgeR: number,
): string {
  const dir = toX >= fromX ? 1 : -1;
  const sweep = dir === 1 ? 1 : 0;
  const ordered = [...bridges].sort((a, b) => (dir === 1 ? a - b : b - a));
  let d = "";
  let cursor = fromX;

  for (const bx of ordered) {
    const startHop = bx - dir * bridgeR;
    const endHop = bx + dir * bridgeR;
    // Skip bridges too close to segment ends or to the previous hop.
    if (dir === 1 ? startHop <= cursor + 2 || endHop >= toX - 2 : startHop >= cursor - 2 || endHop <= toX + 2) {
      continue;
    }
    d += ` L ${startHop} ${y} a ${bridgeR} ${bridgeR} 0 0 ${sweep} ${dir * bridgeR * 2} 0`;
    cursor = endHop;
  }

  d += ` L ${toX} ${y}`;
  return d;
}

/**
 * Builds rounded orthogonal SVG paths for all edges, adding semicircular hop bridges
 * wherever a horizontal segment crosses a perpendicular line from another family branch.
 */
export function buildRoutedPaths(edges: RoutableEdge[]): Map<string, RoutedEdgePaths> {
  const horizontals: SegmentH[] = [];
  const verticals: SegmentV[] = [];

  for (const e of edges) {
    if (e.busY === undefined) {
      if (Math.abs(e.sy - e.ty) < 0.5 && Math.abs(e.tx - e.sx) > 1) {
        horizontals.push({ edgeId: e.id, groupKey: e.groupKey, y: e.sy, x1: Math.min(e.sx, e.tx), x2: Math.max(e.sx, e.tx) });
      }
      continue;
    }
    const { sx, sy, tx, ty, busY } = e;
    if (Math.abs(busY - sy) > 0.5) {
      verticals.push({ edgeId: e.id, groupKey: e.groupKey, x: sx, y1: Math.min(sy, busY), y2: Math.max(sy, busY) });
    }
    if (Math.abs(tx - sx) > 0.5) {
      horizontals.push({ edgeId: e.id, groupKey: e.groupKey, y: busY, x1: Math.min(sx, tx), x2: Math.max(sx, tx) });
    }
    if (Math.abs(ty - busY) > 0.5) {
      verticals.push({ edgeId: e.id, groupKey: e.groupKey, x: tx, y1: Math.min(busY, ty), y2: Math.max(busY, ty) });
    }
  }

  // Find crossing X points for each horizontal segment.
  const bridgesByEdge = new Map<string, number[]>();
  for (const h of horizontals) {
    const xs: number[] = [];
    for (const v of verticals) {
      if (v.groupKey === h.groupKey) continue;
      if (v.x > h.x1 + 8 && v.x < h.x2 - 8 && h.y > v.y1 + 4 && h.y < v.y2 - 4) {
        xs.push(v.x);
      }
    }
    if (xs.length > 0) bridgesByEdge.set(h.edgeId, xs);
  }

  const out = new Map<string, RoutedEdgePaths>();
  const bridgeR = 6;

  for (const e of edges) {
    const bridges = bridgesByEdge.get(e.id) ?? [];
    if (e.busY === undefined || Math.abs(e.tx - e.sx) < 1) {
      const d = `M ${e.sx} ${e.sy}${bridges.length ? buildHSegmentWithHops(e.sy, e.sx, e.tx, bridges, bridgeR) : ` L ${e.tx} ${e.ty}`}`;
      const reverseD = `M ${e.tx} ${e.ty}${bridges.length ? buildHSegmentWithHops(e.sy, e.tx, e.sx, bridges, bridgeR) : ` L ${e.sx} ${e.sy}`}`;
      out.set(e.id, { d, reverseD, hasBridge: bridges.length > 0 });
      continue;
    }

    const { sx, sy, tx, ty, busY } = e;
    const dx = tx - sx;
    const dirX = dx >= 0 ? 1 : -1;
    const dirY1 = busY >= sy ? 1 : -1;
    const dirY2 = ty >= busY ? 1 : -1;
    const r = Math.min(10, Math.abs(dx) / 2, Math.abs(busY - sy), Math.abs(ty - busY));

    // Forward: (sx, sy) -> corner1 -> horizontal bus -> corner2 -> (tx, ty)
    const c1yStart = busY - dirY1 * r;
    const c1xEnd = sx + dirX * r;
    const c2xStart = tx - dirX * r;
    const c2yEnd = busY + dirY2 * r;

    const d = [
      `M ${sx} ${sy}`,
      `L ${sx} ${c1yStart}`,
      `Q ${sx} ${busY} ${c1xEnd} ${busY}`,
      buildHSegmentWithHops(busY, c1xEnd, c2xStart, bridges, bridgeR),
      `Q ${tx} ${busY} ${tx} ${c2yEnd}`,
      `L ${tx} ${ty}`,
    ].join(" ");

    // Reversed: (tx, ty) -> corner2 -> horizontal bus -> corner1 -> (sx, sy)
    const reverseD = [
      `M ${tx} ${ty}`,
      `L ${tx} ${c2yEnd}`,
      `Q ${tx} ${busY} ${c2xStart} ${busY}`,
      buildHSegmentWithHops(busY, c2xStart, c1xEnd, bridges, bridgeR),
      `Q ${sx} ${busY} ${sx} ${c1yStart}`,
      `L ${sx} ${sy}`,
    ].join(" ");

    out.set(e.id, { d, reverseD, hasBridge: bridges.length > 0 });
  }

  return out;
}
