"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { relativesOf, SIDE_TITLES, type Side } from "@/lib/relatives";
import type { Person } from "@/lib/types";
import { genderStyle, uiClasses } from "./person-style";
import PersonPicker, { personLabel } from "./PersonPicker";

interface Props {
  people: Person[];
  personId?: string;
  onSelect: (id: string | undefined) => void;
  onInspect: (id: string) => void;
  onEdit: (id: string) => void;
}

/** Long groups show this many people until expanded. */
const PREVIEW = 10;

/** Search for anyone and see all their relatives, grouped by side of the family. */
export default function FamilyPanel({ people, personId, onSelect, onInspect, onEdit }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState<Set<Side>>(new Set());
  const person = personId ? people.find((p) => p.id === personId) : undefined;
  const sections = useMemo(() => (personId ? relativesOf(people, personId) : []), [people, personId]);

  useEffect(() => {
    rootRef.current?.closest("aside")?.querySelector(".overflow-y-auto")?.scrollTo({ top: 0 });
  }, []);

  return (
    <div ref={rootRef} className="space-y-4">
      <PersonPicker label="Find a family member" options={people} value={personId} onChange={onSelect} placeholder="Type name or nickname" />

      {person && (
        <div className={`flex items-center justify-between gap-3 rounded-2xl border ${genderStyle[person.gender].border} ${genderStyle[person.gender].tint} px-3.5 py-3`}>
          <button type="button" onClick={() => onInspect(person.id)} className="min-w-0 flex-1 text-left">
            <p className="font-display truncate text-base font-semibold text-[#1F1A17]">
              {person.name}
              {person.nickname && <span className="font-sans text-sm font-normal italic text-[#6B5E52]"> &ldquo;{person.nickname}&rdquo;</span>}
            </p>
            {person.birthYear !== undefined && <p className="text-xs text-[#6B5E52] tabular-nums">b. {person.birthYear}</p>}
          </button>
          <div className="flex shrink-0 gap-1.5">
            <button type="button" className={uiClasses.compactBtn} onClick={() => onInspect(person.id)}>
              Profile
            </button>
            <button type="button" className={uiClasses.compactBtn} onClick={() => onEdit(person.id)}>
              Edit
            </button>
          </div>
        </div>
      )}

      {person && sections.length === 0 && (
        <p className="rounded-xl border border-[#E4DCCF] bg-[#FAF7F2] px-3.5 py-3 text-sm text-[#6B5E52]">
          No relatives recorded for {person.name} yet.
        </p>
      )}

      {sections.map(({ side, relatives }) => {
        const all = side === "close" || expanded.has(side) || relatives.length <= PREVIEW;
        return (
          <section key={side} className="space-y-1.5">
            <h3 className="flex items-center justify-between border-b border-[#EFE8DC] pb-1 text-xs font-semibold uppercase tracking-wider text-[#6B5E52]">
              <span>{SIDE_TITLES[side]}</span>
              <span className="rounded-full bg-[#F3EDE2] px-2 py-0.5 text-[11px] font-medium text-[#5C5045] tabular-nums">
                {relatives.length}
              </span>
            </h3>
            <ul className="space-y-1">
              {(all ? relatives : relatives.slice(0, PREVIEW)).map((r) => (
                <li key={r.person.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(r.person.id)}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#F3EDE2]/75"
                  >
                    <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${genderStyle[r.person.gender].dot}`} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#1F1A17]">{personLabel(r.person)}</span>
                    <span className="max-w-[52%] text-right text-sm font-semibold text-[#8C3B2B]">
                      {r.relation}
                      {r.term && <span className="block text-xs font-normal text-[#6B5E52]">{r.term}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {!all && (
              <button
                type="button"
                className="min-h-9 px-2.5 text-sm font-medium text-[#8C3B2B] underline hover:text-[#732E20]"
                onClick={() => setExpanded(new Set(expanded).add(side))}
              >
                Show all {relatives.length}
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}
