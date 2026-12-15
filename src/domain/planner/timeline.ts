import type { Leg, PlanStep } from "./plan";

/** 전체 일정을 정류장(node)과 그 사이 이동(edge)이 번갈아 이어지는 한 줄로 편 것 */
export type TimelineItem =
  | {
      kind: "node";
      stopId: string;
      /** 도착 시각 (출발지는 없음) */
      arr?: number;
      /** 출발 시각 (최종 도착지는 없음) */
      dep?: number;
      /** 일정의 몇 번째 장소인가 (0부터). 환승 정류장이면 없음 */
      placeIdx?: number;
    }
  | { kind: "ride"; leg: Extract<Leg, { kind: "ride" }>; /** 앞 편과 같은 정류장에서 이어 탐 */ continues: boolean }
  | { kind: "walk"; leg: Extract<Leg, { kind: "walk" }> }
  /** 같은 장소 안에서 다른 셔틀의 정류장으로 옮김 */
  | { kind: "switch" }
  /** 이 구간부터는 셔틀로 이을 수 없음 */
  | { kind: "gap"; placeIdx: number };

type Node = Extract<TimelineItem, { kind: "node" }>;

/** planItinerary 결과를 이어 붙여 하나의 타임라인으로 만든다 */
export function buildTimeline(steps: PlanStep[]): TimelineItem[] {
  const out: TimelineItem[] = [];
  let cur: Node | null = null;
  for (let i = 0; i < steps.length; i++) {
    const j = steps[i].journey;
    if (!j) {
      out.push({ kind: "gap", placeIdx: i + 1 });
      return out;
    }
    if (!j.legs.length) {
      if (cur) cur.placeIdx = i + 1;
      continue;
    }
    const first = j.legs[0];
    if (!cur) {
      cur = { kind: "node", stopId: first.from, dep: first.dep, placeIdx: i };
      out.push(cur);
    } else if (cur.stopId !== first.from) {
      out.push({ kind: "switch" });
      cur = { kind: "node", stopId: first.from, dep: first.dep };
      out.push(cur);
    }
    let prevRide: Extract<Leg, { kind: "ride" }> | null = null;
    for (const l of j.legs) {
      cur!.dep = l.dep;
      if (l.kind === "ride") {
        out.push({ kind: "ride", leg: l, continues: !!prevRide && prevRide.trip.shuttle.code === l.trip.shuttle.code && prevRide.to === l.from });
        prevRide = l;
      } else {
        out.push({ kind: "walk", leg: l });
        prevRide = null;
      }
      cur = { kind: "node", stopId: l.to, arr: l.arr };
      out.push(cur);
    }
    cur!.placeIdx = i + 1;
  }
  return out;
}
