import { describe, expect, it } from "vitest";
import { moveItem, removeItem, resolveRouteStopPoints, type PointRef } from "./route-order";

describe("moveItem", () => {
  it("위아래로 바꾼다", () => {
    expect(moveItem(["a", "b", "c"], "b", -1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], "b", 1)).toEqual(["a", "c", "b"]);
  });
  it("끝을 넘거나 없는 항목은 null", () => {
    expect(moveItem(["a", "b"], "a", -1)).toBeNull();
    expect(moveItem(["a", "b"], "b", 1)).toBeNull();
    expect(moveItem(["a"], "x", 1)).toBeNull();
  });
});

describe("removeItem", () => {
  it("빼고 나머지 순서를 유지한다", () => {
    expect(removeItem(["a", "b", "c"], "b")).toEqual(["a", "c"]);
    expect(removeItem(["a"], "x")).toBeNull();
  });
});

describe("resolveRouteStopPoints", () => {
  const b: PointRef = { id: "p1", stopId: "s1", pointType: "BOARDING" };
  const a: PointRef = { id: "p2", stopId: "s1", pointType: "ALIGHTING" };
  const other: PointRef = { id: "p3", stopId: "s2", pointType: "BOTH" };

  it("둘 다 없으면 오류", () => expect(resolveRouteStopPoints(null, null).ok).toBe(false));
  it("유형이 맞지 않으면 오류", () => {
    expect(resolveRouteStopPoints(a, null).ok).toBe(false);
    expect(resolveRouteStopPoints(null, b).ok).toBe(false);
  });
  it("다른 정류장이면 오류", () => expect(resolveRouteStopPoints(b, other).ok).toBe(false));
  it("하차만 있어도 정류장을 정한다", () => {
    expect(resolveRouteStopPoints(null, other)).toEqual({
      ok: true,
      value: { stopId: "s2", boardingPointId: null, alightingPointId: "p3" },
    });
  });
  it("같은 정류장 승차·하차", () => {
    const r = resolveRouteStopPoints(b, a);
    expect(r.ok && r.value).toEqual({ stopId: "s1", boardingPointId: "p1", alightingPointId: "p2" });
  });
});
