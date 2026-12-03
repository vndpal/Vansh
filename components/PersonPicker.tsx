"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Person } from "@/lib/types";
import { genderStyle, uiClasses } from "./person-style";

export const personLabel = (p: Person) =>
  `${p.name}${p.nickname ? ` "${p.nickname}"` : ""}${p.birthYear !== undefined ? ` (${p.birthYear})` : ""}`;

/** Search by name or nickname. */
export const matchesName = (p: Person, query: string) =>
  p.name.toLowerCase().includes(query) || !!p.nickname?.toLowerCase().includes(query);

interface Props {
  label: string;
  options: Person[];
  value: string | undefined;
  onChange: (id: string | undefined) => void;
  placeholder?: string;
}

/** Searchable dropdown of people, filtered by name. Works with touch and keyboard. */
export default function PersonPicker({ label, options, value, onChange, placeholder = "Search by name or nickname" }: Props) {
  const inputId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = value ? options.find((p) => p.id === value) : undefined;
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return options
      .filter((p) => matchesName(p, q))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 50);
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as globalThis.Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const choose = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
  };

  return (
    <div ref={rootRef} className="relative">
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-[#4A4036]">
        {label}
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          {selected && !open && (
            <span
              aria-hidden
              className={`pointer-events-none absolute left-3.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full ${genderStyle[selected.gender].dot}`}
            />
          )}
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            autoComplete="off"
            className={`${uiClasses.input} ${selected && !open ? "pl-8" : ""}`}
            placeholder={placeholder}
            value={open ? query : selected ? personLabel(selected) : ""}
            onFocus={() => {
              setQuery("");
              setOpen(true);
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
              if (e.key === "Enter") {
                e.preventDefault();
                if (open && matches[0]) choose(matches[0].id);
              }
            }}
          />
        </div>
        {selected && (
          <button
            type="button"
            className="min-h-11 shrink-0 rounded-xl border border-[#DED4C4] bg-[#FFFDF9] px-3.5 text-sm font-medium text-[#5C5045] hover:bg-[#F3EDE2]"
            onClick={() => onChange(undefined)}
            aria-label={`Clear ${label.toLowerCase()}`}
          >
            Clear
          </button>
        )}
      </div>
      {open && (
        <ul className="absolute z-20 mt-1.5 max-h-60 w-full overflow-y-auto rounded-xl border border-[#E4DCCF] bg-[#FFFDF9] py-1 shadow-[0_12px_28px_-8px_rgba(31,26,23,0.18)]">
          {matches.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="flex min-h-11 w-full items-center gap-2.5 px-3.5 py-2 text-left text-base text-[#1F1A17] hover:bg-[#F3EDE2]"
                onClick={() => choose(p.id)}
              >
                <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${genderStyle[p.gender].dot}`} />
                <span className="min-w-0 flex-1 truncate">{personLabel(p)}</span>
              </button>
            </li>
          ))}
          {matches.length === 0 && <li className="px-3.5 py-3 text-sm text-[#6B5E52]">No matching family members</li>}
        </ul>
      )}
    </div>
  );
}
