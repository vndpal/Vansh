"use client";

import { useMemo, useState } from "react";
import { createPersonRequest, sendTreeRequest } from "@/lib/api-client";
import { buildIndex, descendantIds } from "@/lib/tree";
import type { Gender, Person } from "@/lib/types";
import { genderStyle, uiClasses } from "./person-style";
import PersonPicker, { personLabel } from "./PersonPicker";

export interface PersonPrefill {
  gender?: Gender;
  fatherId?: string;
  motherId?: string;
  spouseIds?: string[];
  /** When adding a parent for an existing person, link the child after creation. */
  childLink?: { childId: string; role: "father" | "mother" };
  contextNote?: string;
}

interface Props {
  people: Person[];
  /** Undefined when adding a new person. */
  personId?: string;
  prefill?: PersonPrefill;
  onSaved: (people: Person[], focusId?: string) => void;
}

export default function PersonPanel({ people, personId, prefill, onSaved }: Props) {
  const existing = personId ? people.find((p) => p.id === personId) : undefined;
  const [name, setName] = useState(existing?.name ?? "");
  const [nickname, setNickname] = useState(existing?.nickname ?? "");
  const [gender, setGender] = useState<Gender>(existing?.gender ?? prefill?.gender ?? "male");
  const [birthYear, setBirthYear] = useState(existing?.birthYear?.toString() ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [fatherId, setFatherId] = useState(existing?.fatherId ?? prefill?.fatherId);
  const [motherId, setMotherId] = useState(existing?.motherId ?? prefill?.motherId);
  // The parent that was filled in from the other parent's spouse, if any.
  const [autoFilled, setAutoFilled] = useState<"father" | "mother">();
  const [spouseIds, setSpouseIds] = useState(existing?.spouseIds ?? prefill?.spouseIds ?? []);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // A parent cannot be this person or one of their descendants.
  const parentOptions = useMemo(() => {
    const blocked = personId ? descendantIds(buildIndex(people), personId) : new Set<string>();
    if (personId) blocked.add(personId);
    const allowed = people.filter((p) => !blocked.has(p.id));
    return { male: allowed.filter((p) => p.gender === "male"), female: allowed.filter((p) => p.gender === "female") };
  }, [people, personId]);
  const spouseOptions = people.filter((p) => p.id !== personId && !spouseIds.includes(p.id));

  // Choosing one parent fills in the other with that parent's spouse, when there is exactly
  // one. It never replaces a parent the user chose, and the filled-in one can be changed.
  function chooseParent(role: "father" | "mother", id: string | undefined) {
    const other = role === "father" ? "mother" : "father";
    const set = { father: setFatherId, mother: setMotherId };
    set[role](id);
    if (autoFilled === role) setAutoFilled(undefined);
    const otherId = role === "father" ? motherId : fatherId;
    if (!id || (otherId && autoFilled !== other)) return;
    const spouses = parentOptions[other === "father" ? "male" : "female"].filter((p) => p.spouseIds.includes(id));
    const spouse = spouses.length === 1 ? spouses[0].id : undefined;
    set[other](spouse);
    setAutoFilled(spouse ? other : undefined);
  }

  const autoFilledNote = (role: "father" | "mother") => {
    const from = people.find((p) => p.id === (role === "father" ? motherId : fatherId));
    if (autoFilled !== role || !from) return null;
    return (
      <p className="mt-1.5 text-xs text-[#6B5E52]">
        Filled in as {from.name}&apos;s {role === "father" ? "husband" : "wife"}. Change it if that&apos;s wrong.
      </p>
    );
  };

  async function run(action: () => Promise<{ people: Person[]; focusId?: string }>) {
    setBusy(true);
    setError("");
    try {
      const result = await action();
      onSaved(result.people, result.focusId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    const body = { name, nickname, gender, birthYear: birthYear.trim() || undefined, notes, fatherId, motherId, spouseIds };

    if (personId) {
      run(async () => ({
        people: await sendTreeRequest(`/api/people/${personId}`, "PUT", body),
        focusId: personId,
      }));
      return;
    }

    run(async () => {
      const created = await createPersonRequest(body);
      if (prefill?.childLink) {
        const child = created.people.find((p) => p.id === prefill.childLink!.childId);
        if (child) {
          const updatedChild = {
            name: child.name,
            nickname: child.nickname,
            gender: child.gender,
            birthYear: child.birthYear,
            notes: child.notes,
            fatherId: prefill.childLink.role === "father" ? created.id : child.fatherId,
            motherId: prefill.childLink.role === "mother" ? created.id : child.motherId,
            spouseIds: child.spouseIds,
          };
          const linkedPeople = await sendTreeRequest(`/api/people/${child.id}`, "PUT", updatedChild);
          return { people: linkedPeople, focusId: created.id };
        }
      }
      return { people: created.people, focusId: created.id };
    });
  }

  if (personId && !existing) return <p className="text-sm text-[#6B5E52]">This person no longer exists.</p>;

  return (
    <form onSubmit={save} className="space-y-4">
      {prefill?.contextNote && (
        <div className="rounded-xl border border-[#E4DCCF] bg-[#F3EDE2]/80 px-3.5 py-2.5 text-sm font-medium text-[#4A4036]">
          {prefill.contextNote}
        </div>
      )}

      <div>
        <label htmlFor="person-name" className="mb-1.5 block text-sm font-medium text-[#4A4036]">
          Full name
        </label>
        <input
          id="person-name"
          required
          autoFocus={!personId}
          maxLength={100}
          placeholder="e.g. Ramesh Sharma"
          className={uiClasses.input}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="person-nickname" className="mb-1.5 block text-sm font-medium text-[#4A4036]">
            Nickname <span className="font-normal text-[#9A8D7E]">(optional)</span>
          </label>
          <input
            id="person-nickname"
            maxLength={50}
            placeholder="e.g. Pappu, Guddu"
            className={uiClasses.input}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="person-birth" className="mb-1.5 block text-sm font-medium text-[#4A4036]">
            Birth year <span className="font-normal text-[#9A8D7E]">(optional)</span>
          </label>
          <input
            id="person-birth"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            placeholder="e.g. 1968"
            className={`${uiClasses.input} tabular-nums`}
            value={birthYear}
            onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, ""))}
          />
        </div>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-[#4A4036]">Gender</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["male", "female"] as const).map((g) => {
            const active = gender === g;
            const st = genderStyle[g];
            return (
              <label
                key={g}
                className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold capitalize transition-colors ${
                  active ? `${st.border} ${st.tint} text-[#1F1A17] ring-2 ring-[#8C3B2B]/15` : "border-[#E4DCCF] bg-[#FFFDF9] text-[#5C5045] hover:bg-[#F3EDE2]"
                }`}
              >
                <input
                  type="radio"
                  name="gender"
                  className="sr-only"
                  checked={active}
                  onChange={() => setGender(g)}
                />
                <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${st.dot}`} />
                {g}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="person-notes" className="mb-1.5 block text-sm font-medium text-[#4A4036]">
          Notes <span className="font-normal text-[#9A8D7E]">(optional)</span>
        </label>
        <textarea
          id="person-notes"
          rows={3}
          maxLength={2000}
          placeholder="Hometown, stories, memories..."
          className={uiClasses.input}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div className="space-y-4 rounded-2xl border border-[#EFE8DC] bg-[#FAF7F2] p-3.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#6B5E52]">Family links</p>
        <div>
          <PersonPicker label="Father" options={parentOptions.male} value={fatherId} onChange={(id) => chooseParent("father", id)} />
          {autoFilledNote("father")}
        </div>
        <div>
          <PersonPicker label="Mother" options={parentOptions.female} value={motherId} onChange={(id) => chooseParent("mother", id)} />
          {autoFilledNote("mother")}
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-[#4A4036]">Spouses</p>
          {spouseIds.length === 0 && <p className="mb-2 text-xs text-[#6B5E52]">No spouses linked yet</p>}
          <ul className="mb-2 space-y-1.5">
            {spouseIds.map((id) => {
              const spouse = people.find((p) => p.id === id);
              return (
                <li key={id} className="flex items-center justify-between gap-2 rounded-xl border border-[#E4DCCF] bg-[#FFFDF9] px-3 py-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    {spouse && <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${genderStyle[spouse.gender].dot}`} />}
                    <span className="truncate font-medium text-[#1F1A17]">{spouse ? personLabel(spouse) : "Unknown person"}</span>
                  </span>
                  <button
                    type="button"
                    className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    onClick={() => setSpouseIds(spouseIds.filter((s) => s !== id))}
                  >
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
          <PersonPicker
            label="Add spouse"
            options={spouseOptions}
            value={undefined}
            onChange={(id) => id && setSpouseIds([...spouseIds, id])}
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2 pt-2">
        <button type="submit" disabled={busy} className={`${uiClasses.primaryBtn} flex-1`}>
          {busy ? "Saving..." : personId ? "Save changes" : "Add to tree"}
        </button>
        {personId &&
          (confirmDelete ? (
            <>
              <button
                type="button"
                disabled={busy}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                onClick={() => run(async () => ({ people: await sendTreeRequest(`/api/people/${personId}`, "DELETE") }))}
              >
                Yes, delete {existing?.name}
              </button>
              <button type="button" className={uiClasses.secondaryBtn} onClick={() => setConfirmDelete(false)}>
                Keep
              </button>
            </>
          ) : (
            <button
              type="button"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50/60 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </button>
          ))}
      </div>
    </form>
  );
}
