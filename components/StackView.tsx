"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { NodeState } from "@/lib/layout";
import { buildStack, type StackEntry, type StackFamily } from "@/lib/stack";
import { buildIndex, isFamilyHead } from "@/lib/tree";
import type { Person } from "@/lib/types";
import { genderStyle, HEAD_HINT, HeadTag } from "./person-style";
import type { Highlight } from "./TreeView";

interface Props {
  people: Person[];
  highlight: Highlight | null;
  selectedId?: string;
  onSelect: (id: string) => void;
}

/** Collects every collapsible family head id inside a stack tree. */
function collectFamilyIds(families: StackFamily[]): string[] {
  const ids: string[] = [];
  const visit = (fam: StackFamily) => {
    ids.push(fam.head.id);
    for (const child of fam.children) {
      if (child.family) visit(child.family);
    }
  };
  for (const fam of families) visit(fam);
  return ids;
}

/** Families as nested lists: the head and his wives on one line, their children indented below. */
export default function StackView({ people, highlight, selectedId, onSelect }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const { stack, index, heads, allFamilyIds } = useMemo(() => {
    const index = buildIndex(people);
    const heads = new Set(people.filter((p) => isFamilyHead(index, p.id)).map((p) => p.id));
    const stack = buildStack(people);
    return { stack, index, heads, allFamilyIds: collectFamilyIds(stack.families) };
  }, [people]);

  // A new highlight opens every family so nobody highlighted is hidden.
  const [shownHighlight, setShownHighlight] = useState(highlight);
  if (highlight !== shownHighlight) {
    setShownHighlight(highlight);
    if (highlight) setCollapsed(new Set());
  }

  useEffect(() => {
    rootRef.current?.querySelector("[data-highlight]")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [highlight]);

  const toggle = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const allCollapsed = allFamilyIds.length > 0 && allFamilyIds.every((id) => collapsed.has(id));
  const toggleAll = () => setCollapsed(allCollapsed ? new Set() : new Set(allFamilyIds));

  const stateOf = (id: string): NodeState => (highlight ? (highlight.nodeIds.has(id) ? "highlight" : "dim") : "normal");

  function chip(person: Person) {
    const state = stateOf(person.id);
    const isHead = heads.has(person.id);
    const isSelected = selectedId === person.id;
    const { border, tint, stripe } = genderStyle[person.gender];
    return (
      <button
        type="button"
        title={isHead ? HEAD_HINT : undefined}
        data-highlight={state === "highlight" || undefined}
        onClick={() => onSelect(person.id)}
        className={`relative inline-flex min-h-10 min-w-0 max-w-full scroll-mb-6 scroll-mt-24 items-center gap-1.5 overflow-hidden rounded-xl border px-3 py-1.5 pl-3.5 text-left transition-all ${border} ${
          state === "highlight"
            ? "bg-amber-50 ring-2 ring-amber-500"
            : isSelected
              ? `${tint} ring-2 ring-[#8C3B2B]`
              : `${tint} hover:shadow-xs`
        } ${state === "dim" ? "opacity-25" : ""}`}
      >
        <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${stripe}`} />
        {isHead && <HeadTag />}
        <span className="truncate text-sm font-semibold text-[#1F1A17]">{person.name}</span>
        {person.nickname && <span className="shrink-0 text-xs italic text-[#6B5E52]">&ldquo;{person.nickname}&rdquo;</span>}
        {person.birthYear !== undefined && <span className="shrink-0 text-xs text-[#6B5E52] tabular-nums">{person.birthYear}</span>}
      </button>
    );
  }

  // A person and their spouses, joined by a short line like in the tree.
  function couple(person: Person, spouses: Person[], note?: React.ReactNode) {
    return (
      <>
        {chip(person)}
        {note}
        {spouses.map((spouse) => (
          <span key={spouse.id} className="flex min-w-0 items-center gap-1.5">
            <span aria-hidden className="h-0.5 w-3 shrink-0 bg-[#C4B8A5]" />
            <span className="sr-only">married to</span>
            {chip(spouse)}
          </span>
        ))}
      </>
    );
  }

  function familyBlock(family: StackFamily, note?: React.ReactNode) {
    const { head, children } = family;
    const open = !collapsed.has(head.id);
    return (
      <div>
        <div className="flex items-start gap-1.5">
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${open ? "Hide" : "Show"} ${head.name}'s children`}
            onClick={() => toggle(head.id)}
            className="flex h-10 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B5E52] hover:bg-[#F3EDE2] hover:text-[#1F1A17]"
          >
            <svg viewBox="0 0 20 20" aria-hidden className={`h-4 w-4 transition-transform ${open ? "rotate-90" : ""}`}>
              <path d="M7 4l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {couple(head, family.spouses, note)}
            {!open && (
              <span className="rounded-full bg-[#F3EDE2] px-2 py-0.5 text-xs font-medium text-[#5C5045]">
                {children.length} {children.length === 1 ? "child" : "children"}
              </span>
            )}
          </div>
        </div>
        {open && (
          <ul className="ml-4 mt-2 space-y-2 border-l-2 border-[#E4DCCF] pl-3">
            {children.map((entry) => (
              <li key={entry.person.id}>{entryRow(entry, family)}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  function entryRow(entry: StackEntry, parent: StackFamily) {
    // With more than one wife, say whose child this is.
    const mother = parent.spouses.length > 1 && entry.person.motherId ? index.byId.get(entry.person.motherId) : undefined;
    const note = mother && <span className="text-xs italic text-[#6B5E52]">mother: {mother.name}</span>;
    if (entry.family) return familyBlock(entry.family, entry.family.head.id === entry.person.id ? note : undefined);
    return <div className="flex min-w-0 flex-wrap items-center gap-1.5 pl-9">{couple(entry.person, entry.spouses, note)}</div>;
  }

  return (
    <div ref={rootRef} className="h-full overflow-y-auto bg-[#FAF7F2] px-3 pb-24 pt-4 md:pb-8 md:pt-16">
      <div className="mx-auto max-w-3xl space-y-3">
        {allFamilyIds.length > 0 && (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={toggleAll}
              className="rounded-lg border border-[#DED4C4] bg-[#FFFDF9] px-3 py-1.5 text-xs font-medium text-[#4A4036] shadow-2xs hover:bg-[#F3EDE2]"
            >
              {allCollapsed ? "Expand all branches" : "Collapse all branches"}
            </button>
          </div>
        )}

        {stack.families.map((family) => (
          <section key={family.head.id} className="rounded-2xl border border-[#E4DCCF] bg-[#FFFDF9] p-3 shadow-2xs sm:p-4">
            {familyBlock(family)}
          </section>
        ))}

        {stack.others.length > 0 && (
          <section className="rounded-2xl border border-[#E4DCCF] bg-[#FFFDF9] p-3 shadow-2xs sm:p-4">
            <h2 className="mb-2.5 px-1 text-xs font-semibold uppercase tracking-wider text-[#6B5E52]">Other members</h2>
            <ul className="space-y-2">
              {stack.others.map((entry) => (
                <li key={entry.person.id} className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {couple(entry.person, entry.spouses)}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
