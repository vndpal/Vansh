"use client";

import { useState } from "react";
import { findRelationship, type Relationship } from "@/lib/kinship";
import type { Person } from "@/lib/types";
import { genderStyle, uiClasses } from "./person-style";
import PersonPicker from "./PersonPicker";

interface Props {
  people: Person[];
  initialAId?: string;
  onPath: (path: string[] | null) => void;
  onInspectPerson?: (id: string) => void;
}

export default function FinderPanel({ people, initialAId, onPath, onInspectPerson }: Props) {
  const [aId, setAId] = useState<string | undefined>(initialAId);
  const [bId, setBId] = useState<string | undefined>();
  const [result, setResult] = useState<{ relationship: Relationship; a: Person; b: Person } | null>(null);
  const [error, setError] = useState("");

  function evaluate(fromId: string | undefined, toId: string | undefined) {
    setAId(fromId);
    setBId(toId);
    const a = fromId ? people.find((p) => p.id === fromId) : undefined;
    const b = toId ? people.find((p) => p.id === toId) : undefined;
    if (!a || !b) {
      setError("");
      setResult(null);
      onPath(null);
      return;
    }
    if (a.id === b.id) {
      setError("Pick two different people to see how they are related.");
      setResult(null);
      onPath(null);
      return;
    }
    const relationship = findRelationship(people, a.id, b.id);
    setError("");
    setResult({ relationship, a, b });
    onPath(relationship.connected ? relationship.path : null);
  }

  function reverse() {
    evaluate(bId, aId);
  }

  function clear() {
    evaluate(undefined, undefined);
  }

  const r = result?.relationship;

  return (
    <div className="space-y-4">
      <div className="space-y-2.5 rounded-2xl border border-[#EFE8DC] bg-[#FAF7F2] p-3.5">
        <PersonPicker label="Person A" options={people} value={aId} onChange={(id) => evaluate(id, bId)} />
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <button
            type="button"
            disabled={!aId && !bId}
            onClick={reverse}
            aria-label="Swap Person A and Person B"
            className={uiClasses.compactBtn}
          >
            <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4 text-[#6B5E52]">
              <path
                d="M6 3v13m0 0l-3-3m3 3l3-3M14 17V4m0 0l-3 3m3-3l3 3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Swap A &amp; B
          </button>
          {(aId || bId) && (
            <button type="button" onClick={clear} className="text-xs font-medium text-[#6B5E52] hover:text-[#1F1A17] hover:underline">
              Clear both
            </button>
          )}
        </div>
        <PersonPicker label="Person B" options={people} value={bId} onChange={(id) => evaluate(aId, id)} />
      </div>

      {!aId || !bId ? (
        <p className="text-center text-sm text-[#6B5E52]">
          Choose two people above to automatically reveal their relationship and path on the tree.
        </p>
      ) : null}

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
          {error}
        </p>
      )}

      {result && r && !r.connected && (
        <div className="rounded-2xl border border-[#E4DCCF] bg-[#F3EDE2]/70 p-4 text-sm text-[#4A4036]">
          <span className="font-semibold">{result.a.name}</span> and <span className="font-semibold">{result.b.name}</span> are not connected in this tree yet.
        </div>
      )}

      {r?.connected && result && (
        <div className="space-y-4 rounded-2xl border border-amber-300/80 bg-amber-50/75 p-4">
          {r.hindi ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-800/80">Relationship</p>
              <p className="mt-1 text-base text-[#1F1A17]">
                {result.b.name} is {result.a.name}&apos;s{" "}
                <span className="font-display text-xl font-semibold text-[#8C3B2B]">{r.hindi}</span>
                {r.term && <span className="text-sm text-[#6B5E52]"> ({r.term})</span>}
              </p>
            </div>
          ) : (
            r.term && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-800/80">Relationship</p>
                <p className="font-display mt-1 text-xl font-semibold text-[#8C3B2B]">{r.term}</p>
              </div>
            )
          )}

          <p className="text-sm font-medium text-[#2D2620]">{r.sentence}.</p>

          {/* Interactive step-by-step path pills */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B5E52]">Connection path</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {r.path.map((id, i) => {
                const member = people.find((p) => p.id === id);
                if (!member) return null;
                const st = genderStyle[member.gender];
                const stepWord = r.words[i];
                return (
                  <span key={`${id}-${i}`} className="inline-flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInspectPerson?.(member.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#DED4C4] bg-[#FFFDF9] px-2.5 py-1 text-xs font-semibold text-[#1F1A17] shadow-2xs transition-colors hover:border-[#8C3B2B] hover:bg-[#F8F3EA]"
                    >
                      <span aria-hidden className={`h-2 w-2 rounded-full ${st.dot}`} />
                      {member.name}
                    </button>
                    {stepWord && (
                      <span className="inline-flex items-center gap-1 text-xs text-[#6B5E52]">
                        <span aria-hidden>→</span>
                        <span className="italic">{stepWord}</span>
                        <span aria-hidden>→</span>
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>

          {r.hindi?.includes(" or ") && (
            <p className="rounded-xl bg-[#FFFDF9]/80 px-3 py-2 text-xs text-[#6B5E52]">
              Tip: Add birth years to tell elder from younger (Tau or Chacha, Jeth or Devar, Bhabhi or Bahu).
            </p>
          )}
        </div>
      )}
    </div>
  );
}
