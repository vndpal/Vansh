"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildHeadsView } from "@/lib/heads-view";
import { inLawFamilies, openFor, shownPeople } from "@/lib/inlaws";
import { layoutTree, pairKey } from "@/lib/layout";
import { buildIndex, closeFamilyOf, familyOf, isFamilyHead } from "@/lib/tree";
import type { Person } from "@/lib/types";
import FamilyPanel from "./FamilyPanel";
import FinderPanel from "./FinderPanel";
import { genderStyle, HeadTag, uiClasses } from "./person-style";
import PersonPanel, { type PersonPrefill } from "./PersonPanel";
import PersonProfilePanel from "./PersonProfilePanel";
import SideSheet from "./SideSheet";
import StackView from "./StackView";
import TreeView, { type Highlight } from "./TreeView";

type Panel =
  | { kind: "profile"; id: string }
  | { kind: "person"; id?: string; prefill?: PersonPrefill; returnToId?: string }
  | { kind: "find"; initialAId?: string; returnToId?: string }
  | { kind: "family"; id?: string; returnToId?: string }
  | null;

type View = "tree" | "stack";
type TreeMode = "heads" | "all";
/** Who is highlighted, and which pairs of them to draw the lines between. */
type Selection = { ids: string[]; pairs: Array<[string, string]> } & Pick<Highlight, "headId" | "focusId" | "path">;

export default function FamilyApp({ initialPeople }: { initialPeople: Person[] }) {
  const [people, setPeople] = useState(initialPeople);
  const [view, setView] = useState<View>("tree");
  const [treeMode, setTreeMode] = useState<TreeMode>("heads");
  const [expandedHeads, setExpandedHeads] = useState<Set<string>>(new Set());
  const [fitTrigger, setFitTrigger] = useState(0);
  const [panel, setPanel] = useState<Panel>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const index = useMemo(() => buildIndex(people), [people]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as globalThis.Node)) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [menuOpen]);

  // In-law families (a son's wife's family, a daughter's husband's family) start folded away
  // in the tree; `open` holds the people who married in whose families are shown.
  const inLaws = useMemo(() => inLawFamilies(people), [people]);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const shown = useMemo(() => shownPeople(inLaws, open), [inLaws, open]);
  const visibleBase = useMemo(() => people.filter((p) => shown.has(p.id)), [people, shown]);

  const activePersonId =
    panel?.kind === "profile" ? panel.id : panel?.kind === "person" ? panel.id : panel?.kind === "family" ? panel.id : undefined;

  const alwaysVisibleIds = useMemo(() => {
    const ids = new Set<string>(selection?.ids);
    if (activePersonId) ids.add(activePersonId);
    return ids;
  }, [selection, activePersonId]);

  const headsView = useMemo(
    () => buildHeadsView(visibleBase, expandedHeads, alwaysVisibleIds),
    [visibleBase, expandedHeads, alwaysVisibleIds],
  );

  const layout = useMemo(
    () =>
      treeMode === "heads"
        ? layoutTree(headsView.people, { bridges: headsView.bridges, compact: expandedHeads.size === 0 })
        : layoutTree(visibleBase),
    [treeMode, headsView, visibleBase, expandedHeads.size],
  );

  const toggles = useMemo(
    () => new Map([...inLaws.families].filter(([id]) => shown.has(id)).map(([id, ids]) => [id, { count: ids.length, open: open.has(id) }])),
    [inLaws, shown, open],
  );
  const headToggles = useMemo(() => {
    if (treeMode !== "heads") return undefined;
    const map = new Map<string, { hiddenCount: number; expanded: boolean }>();
    for (const [id, hiddenCount] of headsView.hiddenCounts) {
      map.set(id, { hiddenCount, expanded: expandedHeads.has(id) });
    }
    return map;
  }, [treeMode, headsView, expandedHeads]);

  const allOpen = inLaws.families.size > 0 && [...inLaws.families.keys()].every((id) => open.has(id));
  const toggleInLaws = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  // The highlighted lines come from the current layout, which changes as families open.
  const nodeIds = useMemo(() => new Set(selection?.ids), [selection]);
  const highlight = useMemo<Highlight | null>(() => {
    if (!selection) return null;
    const edgeIds = new Set<string>();
    for (const [a, b] of selection.pairs) for (const id of layout.linkEdges.get(pairKey(a, b)) ?? []) edgeIds.add(id);
    return { nodeIds, edgeIds, headId: selection.headId, focusId: selection.focusId, path: selection.path };
  }, [selection, nodeIds, layout]);
  const head = selection?.headId ? index.byId.get(selection.headId) : undefined;
  const focused = selection?.focusId ? index.byId.get(selection.focusId) : undefined;

  // Lights up the given people and the lines between any of the given pairs, opening any
  // folded family they are in.
  function highlightPeople(ids: string[], pairs: Array<[string, string]>, about: Pick<Highlight, "headId" | "focusId" | "path"> = {}) {
    setOpen((prev) => openFor(inLaws, prev, ids));
    setSelection({ ids, pairs, ...about });
  }

  const allPairs = (ids: string[]) => ids.flatMap((a, i) => ids.slice(i + 1).map((b): [string, string] => [a, b]));

  function showPath(path: string[] | null) {
    if (!path) return setSelection(null);
    highlightPeople(path, path.slice(1).map((id, i) => [path[i], id]), { path });
  }

  // Unified card tap: open the person's profile sheet and unfold if needed.
  function selectPerson(id: string) {
    setOpen((prev) => openFor(inLaws, prev, [id]));
    setPanel({ kind: "profile", id });
  }

  function toggleHead(id: string) {
    const isExpanded = expandedHeads.has(id);
    const next = new Set(expandedHeads);
    if (isExpanded) {
      next.delete(id);
      setExpandedHeads(next);
      if (selection?.headId === id) setSelection(null);
      if (next.size === 0) setFitTrigger((n) => n + 1);
      return;
    }
    next.add(id);
    setExpandedHeads(next);
    const family = familyOf(index, id);
    highlightPeople(family, allPairs(family), { headId: id });
  }

  function selectFromTree(id: string) {
    if (treeMode === "heads" && isFamilyHead(index, id)) {
      const hasHidden = (headsView.hiddenCounts.get(id) ?? 0) > 0;
      if (hasHidden || expandedHeads.has(id)) {
        toggleHead(id);
        return;
      }
    }
    selectPerson(id);
  }

  function switchTreeMode(nextMode: TreeMode) {
    setTreeMode(nextMode);
    if (nextMode === "heads") {
      setFitTrigger((n) => n + 1);
    }
  }

  function toggleHighlightForPerson(id: string) {
    if (selection?.headId === id || selection?.focusId === id) {
      setSelection(null);
      return;
    }
    if (isFamilyHead(index, id)) {
      setExpandedHeads((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });
      const family = familyOf(index, id);
      highlightPeople(family, allPairs(family), { headId: id });
    } else {
      const family = closeFamilyOf(index, id);
      highlightPeople(family, allPairs(family), { focusId: id });
    }
    // On mobile, collapse the bottom sheet so the highlighted tree is immediately visible.
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setPanel(null);
    }
  }

  // Search: show everyone related to this person, and light up their close family.
  function focus(id: string | undefined) {
    setPanel((prev) => ({
      kind: "family",
      id,
      returnToId: prev?.kind === "family" ? prev.returnToId : undefined,
    }));
    if (!id) return setSelection(null);
    const family = closeFamilyOf(index, id);
    highlightPeople(family, allPairs(family), { focusId: id });
  }

  function startAddChild(parent: Person) {
    const onlySpouse = parent.spouseIds.length === 1 ? index.byId.get(parent.spouseIds[0]) : undefined;
    const fatherId = parent.gender === "male" ? parent.id : onlySpouse?.gender === "male" ? onlySpouse.id : undefined;
    const motherId = parent.gender === "female" ? parent.id : onlySpouse?.gender === "female" ? onlySpouse.id : undefined;
    const otherName = onlySpouse && onlySpouse.gender !== parent.gender ? ` & ${onlySpouse.name}` : "";
    setPanel({
      kind: "person",
      returnToId: parent.id,
      prefill: {
        fatherId,
        motherId,
        contextNote: `Adding a child of ${parent.name}${otherName}`,
      },
    });
  }

  function startAddSpouse(person: Person) {
    setPanel({
      kind: "person",
      returnToId: person.id,
      prefill: {
        gender: person.gender === "male" ? "female" : "male",
        spouseIds: [person.id],
        contextNote: `Adding spouse for ${person.name}`,
      },
    });
  }

  function startAddParent(child: Person, role: "father" | "mother") {
    const otherParentId = role === "father" ? child.motherId : child.fatherId;
    setPanel({
      kind: "person",
      returnToId: child.id,
      prefill: {
        gender: role === "father" ? "male" : "female",
        spouseIds: otherParentId ? [otherParentId] : undefined,
        childLink: { childId: child.id, role },
        contextNote: `Adding ${child.name}'s ${role}`,
      },
    });
  }

  function saved(next: Person[], focusId?: string) {
    const before = new Set(people.map((p) => p.id));
    const touched = next.filter((p) => !before.has(p.id)).map((p) => p.id);
    if (focusId) touched.push(focusId);
    if (panel?.kind === "person" && panel.id) touched.push(panel.id);
    setOpen((prev) => openFor(inLawFamilies(next), prev, touched));

    if (focusId) {
      const nextIdx = buildIndex(next);
      const savedPerson = nextIdx.byId.get(focusId);
      if (savedPerson) {
        const headsToOpen: string[] = [];
        if (savedPerson.fatherId && isFamilyHead(nextIdx, savedPerson.fatherId)) headsToOpen.push(savedPerson.fatherId);
        for (const s of savedPerson.spouseIds) if (isFamilyHead(nextIdx, s)) headsToOpen.push(s);
        if (isFamilyHead(nextIdx, savedPerson.id)) headsToOpen.push(savedPerson.id);
        if (headsToOpen.length > 0) {
          setExpandedHeads((prev) => {
            const copy = new Set(prev);
            for (const h of headsToOpen) copy.add(h);
            return copy;
          });
        }
      }
    }

    setPeople(next);
    setSelection(null);
    if (focusId && next.some((p) => p.id === focusId)) {
      setPanel({ kind: "profile", id: focusId });
    } else {
      setPanel(null);
    }
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const sheetMeta = (() => {
    if (!panel) return null;
    if (panel.kind === "profile") {
      const p = index.byId.get(panel.id);
      return { title: p?.name ?? "Person", subtitle: "Family member profile", returnToId: undefined };
    }
    if (panel.kind === "find") {
      return { title: "Find relationship", subtitle: "Trace how two members connect", returnToId: panel.returnToId };
    }
    if (panel.kind === "family") {
      return { title: "Search family", subtitle: "Hindi & English kinship directory", returnToId: panel.returnToId };
    }
    return {
      title: panel.id ? "Edit person" : "Add person",
      subtitle: panel.id ? index.byId.get(panel.id)?.name : panel.prefill?.contextNote,
      returnToId: panel.returnToId ?? panel.id,
    };
  })();

  const highlightTargetId = selection?.headId ?? selection?.focusId;

  return (
    <div className="flex h-dvh flex-col bg-[#FAF7F2]">
      <header className="relative z-20 flex items-center gap-1.5 border-b border-[#E4DCCF] bg-[#FFFDF9]/95 px-3 py-2 backdrop-blur-xs sm:gap-2 sm:px-4">
        <div className="mr-auto flex items-baseline gap-2.5">
          <h1 className="font-display text-xl font-semibold tracking-tight text-[#1F1A17] sm:text-2xl">Vansh</h1>
          <span className="hidden rounded-full bg-[#F3EDE2] px-2.5 py-0.5 text-xs font-medium text-[#6B5E52] tabular-nums sm:inline-block">
            {people.length} {people.length === 1 ? "member" : "members"}
          </span>
        </div>

        <button
          type="button"
          className={uiClasses.compactBtn}
          aria-label="Search family"
          onClick={() => setPanel({ kind: "family" })}
        >
          <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4 text-[#5C5045]">
            <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
            <path d="M13 13l4.5 4.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          </svg>
          <span className="hidden sm:inline">Search</span>
        </button>

        <button
          type="button"
          className={uiClasses.compactBtn}
          aria-label="Find relationship"
          onClick={() => setPanel({ kind: "find" })}
        >
          <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4 text-[#5C5045]" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="5" cy="10" r="2.5" />
            <circle cx="15" cy="10" r="2.5" />
            <path d="M7.5 10h5" strokeLinecap="round" />
          </svg>
          <span className="hidden sm:inline">Relation</span>
        </button>

        <button
          type="button"
          className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#8C3B2B] px-3 py-1.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-[#732E20]"
          onClick={() => setPanel({ kind: "person" })}
        >
          <span aria-hidden className="text-base leading-none">+</span>
          <span>Add</span>
          <span className="hidden sm:inline">person</span>
        </button>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-label="More options"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DED4C4] bg-[#FFFDF9] text-[#5C5045] hover:bg-[#F3EDE2]"
          >
            <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4" fill="currentColor">
              <circle cx="4.5" cy="10" r="1.4" />
              <circle cx="10" cy="10" r="1.4" />
              <circle cx="15.5" cy="10" r="1.4" />
            </svg>
          </button>

          {menuOpen && (
            <div className="absolute right-0 z-40 mt-1.5 w-48 rounded-xl border border-[#E4DCCF] bg-[#FFFDF9] p-1.5 shadow-[0_12px_28px_-8px_rgba(31,26,23,0.18)]">
              <div className="border-b border-[#EFE8DC] px-2.5 py-1.5 text-xs text-[#6B5E52] sm:hidden">
                {people.length} {people.length === 1 ? "member" : "members"} in tree
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setLegendOpen(true);
                }}
                className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-[#1F1A17] hover:bg-[#F3EDE2]"
              >
                Tree legend
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50"
              >
                Log out
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <main className="relative min-h-0 flex-1">
          {people.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E4DCCF] bg-[#FFFDF9] text-[#8C3B2B] shadow-2xs">
                <svg viewBox="0 0 24 24" aria-hidden className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <path d="M12 21v-9m0 0c0-3.5-2.5-6-6-6m6 6c0-3.5 2.5-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="12" cy="5" r="2" />
                  <circle cx="6" cy="6" r="1.75" />
                  <circle cx="18" cy="6" r="1.75" />
                </svg>
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-xl font-semibold text-[#1F1A17]">Your family tree starts here</h2>
                <p className="max-w-xs text-sm text-[#6B5E52]">Add the first family member to begin mapping generations and relationships.</p>
              </div>
              <button type="button" className={uiClasses.primaryBtn} onClick={() => setPanel({ kind: "person" })}>
                Add the first person
              </button>
            </div>
          ) : view === "tree" ? (
            <TreeView
              layout={layout}
              highlight={highlight}
              selectedId={activePersonId}
              onSelect={selectFromTree}
              fitScreen={treeMode === "heads" && expandedHeads.size === 0}
              fitTrigger={fitTrigger}
              inLaws={toggles}
              onToggleInLaws={toggleInLaws}
              headToggles={headToggles}
              onToggleHead={toggleHead}
            />
          ) : (
            <StackView people={people} highlight={highlight} selectedId={activePersonId} onSelect={selectPerson} />
          )}

          {/* View Switcher & Tree Mode HUD: thumb-friendly bottom-left on mobile, top-left on desktop */}
          {people.length > 0 && (
            <div className="pointer-events-none absolute bottom-4 left-3 z-10 flex flex-wrap items-center gap-2 pb-[env(safe-area-inset-bottom)] md:bottom-auto md:top-3 md:pb-0">
              <div
                role="group"
                aria-label="View"
                className="pointer-events-auto flex rounded-xl border border-[#DED4C4] bg-[#FFFDF9]/95 p-1 text-sm shadow-[0_4px_14px_-4px_rgba(31,26,23,0.12)] backdrop-blur-xs"
              >
                {(["tree", "stack"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={view === v}
                    onClick={() => setView(v)}
                    className={`min-h-8 rounded-lg px-3 py-1 text-sm font-medium capitalize transition-colors ${
                      view === v ? "bg-[#8C3B2B] text-white shadow-2xs" : "text-[#5C5045] hover:bg-[#F3EDE2]"
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>

              {view === "tree" && headsView.headIds.size > 0 && (
                <div
                  role="group"
                  aria-label="Tree detail"
                  className="pointer-events-auto flex rounded-xl border border-[#DED4C4] bg-[#FFFDF9]/95 p-1 text-sm shadow-[0_4px_14px_-4px_rgba(31,26,23,0.12)] backdrop-blur-xs"
                >
                  {(
                    [
                      { key: "heads", label: "Heads" },
                      { key: "all", label: "All" },
                    ] as const
                  ).map(({ key, label }) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={treeMode === key}
                      onClick={() => switchTreeMode(key)}
                      className={`min-h-8 rounded-lg px-3 py-1 text-sm font-medium transition-colors ${
                        treeMode === key ? "bg-[#2D6A62] text-white shadow-2xs" : "text-[#5C5045] hover:bg-[#F3EDE2]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {view === "tree" && treeMode === "heads" && expandedHeads.size > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setExpandedHeads(new Set());
                    setSelection(null);
                    setFitTrigger((n) => n + 1);
                  }}
                  className="pointer-events-auto min-h-10 rounded-xl border border-[#DED4C4] bg-[#FFFDF9]/95 px-3 py-1.5 text-sm font-medium text-[#1F1A17] shadow-[0_4px_14px_-4px_rgba(31,26,23,0.12)] backdrop-blur-xs hover:bg-[#F3EDE2]"
                >
                  Collapse all
                </button>
              )}

              {view === "tree" && treeMode === "heads" && expandedHeads.size === 0 && (
                <button
                  type="button"
                  title="Fit all heads onto one screen"
                  onClick={() => setFitTrigger((n) => n + 1)}
                  className="pointer-events-auto min-h-10 rounded-xl border border-[#DED4C4] bg-[#FFFDF9]/95 px-3 py-1.5 text-sm font-medium text-[#1F1A17] shadow-[0_4px_14px_-4px_rgba(31,26,23,0.12)] backdrop-blur-xs hover:bg-[#F3EDE2]"
                >
                  Fit screen
                </button>
              )}

              {view === "tree" && treeMode === "all" && inLaws.families.size > 0 && (
                <button
                  type="button"
                  title={allOpen ? "Fold away every in-law family" : "Show every in-law family"}
                  onClick={() => setOpen(allOpen ? new Set() : new Set(inLaws.families.keys()))}
                  className="pointer-events-auto min-h-10 rounded-xl border border-[#DED4C4] bg-[#FFFDF9]/95 px-3 py-1.5 text-sm font-medium text-[#1F1A17] shadow-[0_4px_14px_-4px_rgba(31,26,23,0.12)] backdrop-blur-xs hover:bg-[#F3EDE2]"
                >
                  {allOpen ? "Collapse in-laws" : "Expand in-laws"}
                </button>
              )}
            </div>
          )}

          {/* Highlight Status Pill */}
          {highlight && (
            <div className="absolute left-3 right-3 top-3 z-10 flex justify-center md:left-auto md:right-3 md:justify-end">
              <div className="flex max-w-full items-center gap-1 rounded-full border border-amber-600/20 bg-amber-500 p-1 pl-3 text-sm font-medium text-white shadow-md">
                {head && <span className="truncate">{head.name}&apos;s family</span>}
                {focused && <span className="truncate">{focused.name}&apos;s close family</span>}
                {!head && !focused && <span className="truncate">Relationship path</span>}
                {highlightTargetId && (
                  <button
                    type="button"
                    className="shrink-0 rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold hover:bg-white/30"
                    onClick={() => setPanel({ kind: "profile", id: highlightTargetId })}
                  >
                    Profile
                  </button>
                )}
                {head && treeMode === "heads" && expandedHeads.has(head.id) && (
                  <button
                    type="button"
                    className="shrink-0 rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold hover:bg-white/30"
                    onClick={() => toggleHead(head.id)}
                  >
                    Collapse
                  </button>
                )}
                <button
                  type="button"
                  className="shrink-0 rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold hover:bg-white/30"
                  onClick={() => setSelection(null)}
                >
                  Clear
                </button>
              </div>
            </div>
          )}
        </main>

        {panel && sheetMeta && (
          <SideSheet
            title={sheetMeta.title}
            subtitle={sheetMeta.subtitle}
            onBack={sheetMeta.returnToId ? () => setPanel({ kind: "profile", id: sheetMeta.returnToId! }) : undefined}
            onClose={() => setPanel(null)}
          >
            {panel.kind === "profile" ? (
              <PersonProfilePanel
                key={panel.id}
                people={people}
                personId={panel.id}
                isHighlighted={selection?.headId === panel.id || selection?.focusId === panel.id}
                onSelectPerson={selectPerson}
                onEdit={(id) => setPanel({ kind: "person", id, returnToId: id })}
                onHighlightFamily={toggleHighlightForPerson}
                onFindRelationship={(id) => setPanel({ kind: "find", initialAId: id, returnToId: id })}
                onAddChild={startAddChild}
                onAddSpouse={startAddSpouse}
                onAddParent={startAddParent}
                onViewRelatives={(id) => setPanel({ kind: "family", id, returnToId: id })}
              />
            ) : panel.kind === "find" ? (
              <FinderPanel
                key={panel.initialAId ?? "find"}
                people={people}
                initialAId={panel.initialAId}
                onPath={showPath}
                onInspectPerson={selectPerson}
              />
            ) : panel.kind === "family" ? (
              <FamilyPanel
                key={panel.id ?? "none"}
                people={people}
                personId={panel.id}
                onSelect={focus}
                onInspect={selectPerson}
                onEdit={(id) => setPanel({ kind: "person", id, returnToId: id })}
              />
            ) : (
              <PersonPanel
                key={`${panel.id ?? "new"}-${panel.prefill?.contextNote ?? ""}`}
                people={people}
                personId={panel.id}
                prefill={panel.prefill}
                onSaved={saved}
              />
            )}
          </SideSheet>
        )}
      </div>

      {/* Tree Legend Dialog */}
      {legendOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tree legend"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A17]/35 p-4 backdrop-blur-[1px]"
          onClick={() => setLegendOpen(false)}
        >
          <div
            className="w-full max-w-sm space-y-4 rounded-2xl border border-[#E4DCCF] bg-[#FFFDF9] p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#1F1A17]">Tree legend</h2>
              <button
                type="button"
                onClick={() => setLegendOpen(false)}
                className="rounded-lg px-2.5 py-1 text-sm font-medium text-[#6B5E52] hover:bg-[#F3EDE2]"
              >
                Done
              </button>
            </div>
            <ul className="space-y-3 text-sm text-[#4A4036]">
              <li className="flex items-center gap-3">
                <span className={`h-5 w-5 shrink-0 rounded-md border ${genderStyle.male.border} ${genderStyle.male.tint}`} />
                <span>Male family member (Heritage Sage)</span>
              </li>
              <li className="flex items-center gap-3">
                <span className={`h-5 w-5 shrink-0 rounded-md border ${genderStyle.female.border} ${genderStyle.female.tint}`} />
                <span>Female family member (Plum Rose)</span>
              </li>
              <li className="flex items-center gap-3">
                <HeadTag />
                <span>Family head (father with children in the tree)</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="shrink-0 rounded-full border border-[#2D6A62]/35 bg-[#FFFDF9] px-2 py-0.5 text-[10px] font-semibold text-[#22524B]">
                  +4 family
                </span>
                <span>Tap a head or badge to expand their wife and children</span>
              </li>
              <li className="flex items-center gap-3">
                <span aria-hidden className="w-5 shrink-0 border-t-2 border-dashed border-[#B5A692]" />
                <span>Connection via a currently folded spouse or parent</span>
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
