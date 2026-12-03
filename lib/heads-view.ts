// Collapses the tree down to family heads so the whole hierarchy fits on one screen,
// expanding individual heads' wives and children on demand. Pure functions, no I/O.
import { buildIndex, familyOf, isFamilyHead } from "./tree";
import type { Person } from "./types";

export interface HeadBridge {
  parentId: string;
  childId: string;
}

export interface HeadsView {
  people: Person[];
  bridges: HeadBridge[];
  /** Number of currently hidden members in each visible head's immediate family. */
  hiddenCounts: Map<string, number>;
  /** Total number of family heads in `allPeople`. */
  headIds: Set<string>;
}

/**
 * Filters `allPeople` to family heads plus the full family of every head in
 * `expandedHeadIds` (and any `alwaysIncludeIds` such as a search/relationship highlight).
 */
export function buildHeadsView(
  allPeople: Person[],
  expandedHeadIds: Set<string>,
  alwaysIncludeIds?: Iterable<string>,
): HeadsView {
  const index = buildIndex(allPeople);
  const { byId } = index;
  const heads = allPeople.filter((p) => isFamilyHead(index, p.id));
  const headIds = new Set(heads.map((h) => h.id));

  if (heads.length === 0) {
    return { people: allPeople, bridges: [], hiddenCounts: new Map(), headIds };
  }

  const visibleIds = new Set<string>(headIds);
  for (const headId of expandedHeadIds) {
    if (!headIds.has(headId)) continue;
    for (const id of familyOf(index, headId)) visibleIds.add(id);
  }
  if (alwaysIncludeIds) {
    for (const id of alwaysIncludeIds) {
      if (byId.has(id)) visibleIds.add(id);
    }
  }

  const hiddenCounts = new Map<string, number>();
  for (const h of heads) {
    const hidden = familyOf(index, h.id).filter((id) => !visibleIds.has(id)).length;
    hiddenCounts.set(h.id, hidden);
  }

  // Find nearest visible ancestor for a person whose parents are folded away.
  const findVisibleAncestor = (startId: string): string | undefined => {
    const queue = [startId];
    const seen = new Set(queue);
    while (queue.length) {
      const curr = byId.get(queue.shift()!);
      if (!curr) continue;
      for (const parentId of [curr.fatherId, curr.motherId]) {
        if (!parentId || !byId.has(parentId)) continue;
        if (visibleIds.has(parentId)) return parentId;
        if (!seen.has(parentId)) {
          seen.add(parentId);
          queue.push(parentId);
        }
      }
    }
    return undefined;
  };

  // Group visible spouses so we don't add a duplicate bridge if a spouse is already anchored.
  const spouseGroupAnchored = (personId: string): boolean => {
    const seen = new Set<string>([personId]);
    const stack = [personId];
    while (stack.length) {
      const p = byId.get(stack.pop()!);
      if (!p) continue;
      if ((p.fatherId && visibleIds.has(p.fatherId)) || (p.motherId && visibleIds.has(p.motherId))) {
        return true;
      }
      for (const s of p.spouseIds) {
        if (visibleIds.has(s) && !seen.has(s)) {
          seen.add(s);
          stack.push(s);
        }
      }
    }
    return false;
  };

  const bridges: HeadBridge[] = [];
  const bridgedChildren = new Set<string>();
  for (const id of visibleIds) {
    if (bridgedChildren.has(id) || spouseGroupAnchored(id)) continue;
    const p = byId.get(id)!;
    // Try own hidden parents first, then hidden spouses' ancestors (e.g. son-in-law heads).
    let ancestor = findVisibleAncestor(id);
    if (!ancestor) {
      for (const s of p.spouseIds) {
        if (!visibleIds.has(s) && byId.has(s)) {
          ancestor = findVisibleAncestor(s);
          if (ancestor) break;
        }
      }
    }
    if (ancestor && ancestor !== id) {
      bridges.push({ parentId: ancestor, childId: id });
      bridgedChildren.add(id);
    }
  }

  return {
    people: allPeople.filter((p) => visibleIds.has(p.id)),
    bridges,
    hiddenCounts,
    headIds,
  };
}
