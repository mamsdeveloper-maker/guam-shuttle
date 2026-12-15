import { describe, expect, it } from "vitest";
import type { Journey, Leg, PlanStep, PlannerTrip } from "./plan";
import { buildTimeline } from "./timeline";

const trip = (code: string): PlannerTrip => ({ id: code, shuttle: { code, name: code, color: null }, calls: [] });
const ride = (code: string, from: string, to: string, dep: number, arr: number): Leg => ({ kind: "ride", trip: trip(code), from, to, dep, arr, stops: 1 });
const step = (legs: Leg[]): PlanStep => ({ journey: { dep: legs[0].dep, arr: legs[legs.length - 1].arr, legs } as Journey, leaveBy: null });

describe("buildTimeline", () => {
  it("쇼핑몰 → 돈키 셔틀을 한 줄로 이어 보여 준다 (장소 3곳)", () => {
    const t = buildTimeline([
      step([ride("GRS", "GRS-22", "GRS-04", 735, 745)]),
      step([ride("DON", "GRS-04", "VOD-00", 815, 835)]),
    ]);
    expect(t.map((x) => x.kind)).toEqual(["node", "ride", "node", "ride", "node"]);
    const nodes = t.filter((x) => x.kind === "node");
    expect(nodes.map((n) => [n.stopId, n.placeIdx])).toEqual([["GRS-22", 0], ["GRS-04", 1], ["VOD-00", 2]]);
    // 가운데 장소: 도착 12:25, 머문 뒤 출발 13:35
    expect(nodes[1]).toMatchObject({ arr: 745, dep: 815 });
  });

  it("같은 정류장에서 같은 셔틀을 이어 타면 continues", () => {
    const t = buildTimeline([step([ride("GRS", "A", "B", 0, 10), ride("GRS", "B", "C", 10, 20)])]);
    expect(t.filter((x) => x.kind === "ride").map((x) => x.kind === "ride" && x.continues)).toEqual([false, true]);
    // 환승 정류장 B는 장소가 아니다
    expect(t.filter((x) => x.kind === "node").map((n) => n.kind === "node" && n.placeIdx)).toEqual([0, undefined, 1]);
  });

  it("같은 장소의 다른 정류장에서 다시 출발하면 switch를 끼운다", () => {
    const t = buildTimeline([step([ride("GRS", "A", "B", 0, 10)]), step([ride("DON", "B2", "C", 40, 50)])]);
    expect(t.map((x) => x.kind)).toEqual(["node", "ride", "node", "switch", "node", "ride", "node"]);
  });

  it("이을 수 없는 구간은 gap으로 끝낸다", () => {
    const t = buildTimeline([step([ride("GRS", "A", "B", 0, 10)]), { journey: null, leaveBy: null }, { journey: null, leaveBy: null }]);
    expect(t.at(-1)).toEqual({ kind: "gap", placeIdx: 2 });
    expect(t.filter((x) => x.kind === "gap")).toHaveLength(1);
  });
});
