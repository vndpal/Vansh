import { describe, expect, it } from "vitest";
import { assignBusLanes, buildRoutedPaths } from "./edge-routing";

describe("assignBusLanes", () => {
  it("keeps non-overlapping family corridors centered at 0.5", () => {
    const lanes = assignBusLanes([
      { id: "u1", sourceY: 100, targetY: 200, minX: 0, maxX: 200 },
      { id: "u2", sourceY: 100, targetY: 200, minX: 300, maxX: 500 },
    ]);
    expect(lanes.get("u1")).toBe(0.5);
    expect(lanes.get("u2")).toBe(0.5);
  });

  it("separates overlapping horizontal spans onto distinct bus lanes", () => {
    const lanes = assignBusLanes([
      { id: "u1", sourceY: 100, targetY: 200, minX: 0, maxX: 300 },
      { id: "u2", sourceY: 100, targetY: 200, minX: 120, maxX: 400 },
    ]);
    expect(lanes.get("u1")).not.toBe(lanes.get("u2"));
  });
});

describe("buildRoutedPaths", () => {
  it("adds a hop bridge when a horizontal bus crosses another branch's vertical trunk", () => {
    const routed = buildRoutedPaths([
      { id: "branchA", groupKey: "A", sx: 0, sy: 0, tx: 200, ty: 100, busY: 40 },
      { id: "branchB", groupKey: "B", sx: 100, sy: 0, tx: 100, ty: 100, busY: 60 },
    ]);
    expect(routed.get("branchA")?.hasBridge).toBe(true);
    expect(routed.get("branchA")?.d).toContain("a 6 6 0 0");
    expect(routed.get("branchB")?.hasBridge).toBe(false);
  });

  it("does not bridge siblings sharing the same union groupKey", () => {
    const routed = buildRoutedPaths([
      { id: "c1", groupKey: "u1", sx: 100, sy: 0, tx: 0, ty: 100, busY: 50 },
      { id: "c2", groupKey: "u1", sx: 100, sy: 0, tx: 200, ty: 100, busY: 50 },
    ]);
    expect(routed.get("c1")?.hasBridge).toBe(false);
    expect(routed.get("c2")?.hasBridge).toBe(false);
  });
});
