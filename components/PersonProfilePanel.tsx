"use client";

import { useMemo } from "react";
import { buildIndex, byBirthYear, isFamilyHead } from "@/lib/tree";
import type { Person } from "@/lib/types";
import { genderStyle, HeadTag, uiClasses } from "./person-style";

interface Props {
  people: Person[];
  personId: string;
  isHighlighted: boolean;
  onSelectPerson: (id: string) => void;
  onEdit: (id: string) => void;
  onHighlightFamily: (id: string) => void;
  onFindRelationship: (id: string) => void;
  onAddChild: (person: Person) => void;
  onAddSpouse: (person: Person) => void;
  onAddParent: (person: Person, role: "father" | "mother") => void;
  onViewRelatives: (id: string) => void;
}

export default function PersonProfilePanel({
  people,
  personId,
  isHighlighted,
  onSelectPerson,
  onEdit,
  onHighlightFamily,
  onFindRelationship,
  onAddChild,
  onAddSpouse,
  onAddParent,
  onViewRelatives,
}: Props) {
  const index = useMemo(() => buildIndex(people), [people]);
  const person = index.byId.get(personId);

  if (!person) {
    return <p className="text-sm text-[#6B5E52]">This person no longer exists.</p>;
  }

  const style = genderStyle[person.gender];
  const head = isFamilyHead(index, person.id);
  const father = person.fatherId ? index.byId.get(person.fatherId) : undefined;
  const mother = person.motherId ? index.byId.get(person.motherId) : undefined;
  const spouses = person.spouseIds
    .map((id) => index.byId.get(id))
    .filter((p): p is Person => !!p)
    .sort(byBirthYear);
  const children = (index.childrenOf.get(person.id) ?? [])
    .map((id) => index.byId.get(id))
    .filter((p): p is Person => !!p)
    .sort(byBirthYear);

  function memberChip(member: Person, roleLabel?: string) {
    const ms = genderStyle[member.gender];
    return (
      <button
        key={`${roleLabel ?? "m"}-${member.id}`}
        type="button"
        onClick={() => onSelectPerson(member.id)}
        className="flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-[#E4DCCF] bg-[#FFFDF9] px-3 py-2 text-left transition-colors hover:border-[#C7B9A5] hover:bg-[#F8F3EA]"
      >
        <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${ms.dot}`} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-[#1F1A17]">
            {member.name}
            {member.nickname && <span className="font-normal italic text-[#6B5E52]"> &ldquo;{member.nickname}&rdquo;</span>}
          </span>
          {(roleLabel || member.birthYear !== undefined) && (
            <span className="block text-xs text-[#6B5E52] tabular-nums">
              {roleLabel}
              {roleLabel && member.birthYear !== undefined && " · "}
              {member.birthYear !== undefined && `b. ${member.birthYear}`}
            </span>
          )}
        </span>
        <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4 shrink-0 text-[#9A8D7E]" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M7.5 4.5L13 10l-5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    );
  }

  return (
    <div className="space-y-5">
      {/* Identity Card */}
      <div className={`relative overflow-hidden rounded-2xl border ${style.border} ${style.tint} p-4`}>
        <div aria-hidden className={`absolute inset-y-0 left-0 w-1.5 ${style.stripe}`} />
        <div className="flex items-start justify-between gap-3 pl-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${style.badge}`}>
                <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                {style.label}
              </span>
              {head && <HeadTag />}
            </div>
            <h3 className="font-display mt-2 break-words text-2xl font-semibold leading-tight text-[#1F1A17]">
              {person.name}
            </h3>
            {(person.nickname || person.birthYear !== undefined) && (
              <p className="mt-1 text-sm text-[#5C5045] tabular-nums">
                {person.nickname && <span className="italic">&ldquo;{person.nickname}&rdquo;</span>}
                {person.nickname && person.birthYear !== undefined && " · "}
                {person.birthYear !== undefined && `Born ${person.birthYear}`}
              </p>
            )}
          </div>
          <button type="button" onClick={() => onEdit(person.id)} className={uiClasses.compactBtn}>
            <svg viewBox="0 0 20 20" aria-hidden className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M13.5 3.5l3 3L6.5 16.5H3.5v-3l10-10z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Edit
          </button>
        </div>
      </div>

      {/* Contextual Quick-Actions */}
      <section aria-label="Quick actions" className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onHighlightFamily(person.id)}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
              isHighlighted
                ? "border-amber-500 bg-amber-50 text-amber-900"
                : "border-[#DED4C4] bg-[#FFFDF9] text-[#1F1A17] hover:bg-[#F3EDE2]"
            }`}
          >
            <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="10" cy="6" r="2.5" />
              <circle cx="5" cy="13.5" r="2" />
              <circle cx="15" cy="13.5" r="2" />
              <path d="M10 8.5v2.5m0 0l-3.5 1.5M10 11l3.5 1.5" strokeLinecap="round" />
            </svg>
            {isHighlighted ? "Clear highlight" : head ? "Highlight family" : "Close family"}
          </button>

          <button
            type="button"
            onClick={() => onFindRelationship(person.id)}
            className={uiClasses.secondaryBtn}
          >
            <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="5" cy="10" r="2.5" />
              <circle cx="15" cy="10" r="2.5" />
              <path d="M7.5 10h5" strokeLinecap="round" />
            </svg>
            Find relation
          </button>

          <button
            type="button"
            onClick={() => onAddChild(person)}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#DED4C4] bg-[#F8F3EA] px-3 py-2 text-sm font-semibold text-[#1F1A17] transition-colors hover:bg-[#EFE6D6]"
          >
            <span aria-hidden className="text-base leading-none text-[#8C3B2B]">+</span>
            Add child
          </button>

          <button
            type="button"
            onClick={() => onAddSpouse(person)}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#DED4C4] bg-[#F8F3EA] px-3 py-2 text-sm font-semibold text-[#1F1A17] transition-colors hover:bg-[#EFE6D6]"
          >
            <span aria-hidden className="text-base leading-none text-[#8C3B2B]">+</span>
            Add spouse
          </button>
        </div>

        {(!father || !mother) && (
          <div className="flex flex-wrap gap-2">
            {!father && (
              <button
                type="button"
                onClick={() => onAddParent(person, "father")}
                className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#C7B9A5] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-[#5C5045] transition-colors hover:border-[#8C3B2B] hover:text-[#1F1A17]"
              >
                + Add father
              </button>
            )}
            {!mother && (
              <button
                type="button"
                onClick={() => onAddParent(person, "mother")}
                className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#C7B9A5] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-[#5C5045] transition-colors hover:border-[#8C3B2B] hover:text-[#1F1A17]"
              >
                + Add mother
              </button>
            )}
          </div>
        )}
      </section>

      {/* Notes */}
      {person.notes && (
        <section className="rounded-xl border border-[#E4DCCF] bg-[#FAF7F2] p-3.5">
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#6B5E52]">Notes</h4>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#2D2620]">{person.notes}</p>
        </section>
      )}

      {/* Direct Connections */}
      <div className="space-y-4">
        {(father || mother) && (
          <section className="space-y-1.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6B5E52]">Parents</h4>
            <div className="space-y-1.5">
              {father && memberChip(father, "Father")}
              {mother && memberChip(mother, "Mother")}
            </div>
          </section>
        )}

        {spouses.length > 0 && (
          <section className="space-y-1.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6B5E52]">
              {spouses.length === 1 ? "Spouse" : "Spouses"}
            </h4>
            <div className="space-y-1.5">{spouses.map((s) => memberChip(s, s.gender === "male" ? "Husband" : "Wife"))}</div>
          </section>
        )}

        {children.length > 0 && (
          <section className="space-y-1.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6B5E52]">
              Children ({children.length})
            </h4>
            <div className="space-y-1.5">
              {children.map((c) => memberChip(c, c.gender === "male" ? "Son" : "Daughter"))}
            </div>
          </section>
        )}
      </div>

      {/* Deep link to full Hindi/English relatives list */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => onViewRelatives(person.id)}
          className="flex min-h-11 w-full items-center justify-between rounded-xl border border-[#DED4C4] bg-[#F3EDE2]/70 px-4 py-2.5 text-sm font-semibold text-[#1F1A17] transition-colors hover:bg-[#EFE6D6]"
        >
          <span>All relatives &amp; Hindi terms</span>
          <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4 text-[#6B5E52]" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M7.5 4.5L13 10l-5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
