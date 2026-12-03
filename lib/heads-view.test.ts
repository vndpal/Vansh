import { describe, expect, it } from "vitest";
import { buildHeadsView } from "./heads-view";
import { samplePeople } from "./sample-family";
import { buildIndex, familyOf, isFamilyHead } from "./tree";
import type { Person } from "./types";

describe("buildHeadsView", () => {
  it("shows only family heads when none are expanded", () => {
    const index = buildIndex(samplePeople);
    const expectedHeads = samplePeople.filter((p) => isFamilyHead(index, p.id)).map((p) => p.id);
    const view = buildHeadsView(samplePeople, new Set());
    expect(view.people.map((p) => p.id)).toEqual(expectedHeads);
    expect(view.hiddenCounts.get("hari")).toBeGreaterThan(0);
  });

  it("expands a head's entire family when selected", () => {
    const index = buildIndex(samplePeople);
    const mohanFamily = familyOf(index, "mohan");
    const view = buildHeadsView(samplePeople, new Set(["mohan"]));
    const visibleIds = new Set(view.people.map((p) => p.id));
    for (const id of mohanFamily) expect(visibleIds.has(id)).toBe(true);
    expect(view.hiddenCounts.get("mohan")).toBe(0);
  });

  it("bridges a married-in head to his wife's father head when the wife is folded", () => {
    const people: Person[] = [
      { id: "dad", name: "Dad", gender: "male", spouseIds: [] },
      { id: "daughter", name: "Daughter", gender: "female", fatherId: "dad", spouseIds: ["sonInLaw"] },
      { id: "sonInLaw", name: "SonInLaw", gender: "male", spouseIds: ["daughter"] },
      { id: "grandkid", name: "Grandkid", gender: "male", fatherId: "sonInLaw", motherId: "daughter", spouseIds: [] },
    ];
    const collapsed = buildHeadsView(people, new Set());
    expect(collapsed.bridges).toEqual([{ parentId: "dad", childId: "sonInLaw" }]);

    const expanded = buildHeadsView(people, new Set(["dad"]));
    expect(expanded.bridges).toEqual([]);
  });
});
