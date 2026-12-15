/**
 * 여러 셔틀을 갈아타는 일정 계산 (시간표 기반, Connection Scan Algorithm).
 *
 * - 정류장 사이 이동은 같은 날 운행편의 연속 정차 구간(connection)으로만 한다.
 * - 가까운 정류장끼리는 걸어서 갈아탈 수 있다 (직선거리 × 우회계수 / 보행속도).
 * - 같은 정류장에서 갈아탈 때 대기 시간 0분도 허용한다 (순환 노선이 종점에서 다음 편으로 이어지는 경우).
 * 시각은 모두 서비스 기준 자정부터의 분.
 */

export interface PlannerStop {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
}

export interface PlannerTrip {
  id: string;
  shuttle: { code: string; name: string; color: string | null; /** 그날 JCB 카드로 무료 탑승 */ jcbFree?: boolean };
  /** 정차 순서대로 */
  calls: { stopId: string; min: number }[];
}

export type Leg =
  | { kind: "ride"; trip: PlannerTrip; from: string; to: string; dep: number; arr: number; stops: number }
  | { kind: "walk"; from: string; to: string; dep: number; arr: number; meters: number };

export interface Journey {
  dep: number;
  arr: number;
  legs: Leg[];
}

/** 걸어서 갈아탈 수 있는 최대 직선거리 (m) */
export const MAX_WALK_M = 400;
const WALK_M_PER_MIN = 70;
const DETOUR = 1.3;

function distanceM(a: PlannerStop, b: PlannerStop): number | null {
  if (a.lat === null || a.lng === null || b.lat === null || b.lng === null) return null;
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

interface Connection { trip: PlannerTrip; from: string; to: string; dep: number; arr: number; fromIdx: number }
interface Walk { to: string; min: number; meters: number }

export class Planner {
  private readonly conns: Connection[];
  private readonly walks = new Map<string, Walk[]>();

  constructor(readonly stops: PlannerStop[], trips: PlannerTrip[]) {
    this.conns = trips
      .flatMap((trip) => trip.calls.slice(1).map((c, i) => ({ trip, from: trip.calls[i].stopId, to: c.stopId, dep: trip.calls[i].min, arr: c.min, fromIdx: i })))
      .sort((a, b) => a.dep - b.dep || a.arr - b.arr);
    for (const a of stops) {
      const list: Walk[] = [];
      for (const b of stops) {
        if (a.id === b.id) continue;
        const d = distanceM(a, b);
        if (d !== null && d <= MAX_WALK_M) list.push({ to: b.id, min: Math.max(1, Math.ceil((d * DETOUR) / WALK_M_PER_MIN)), meters: Math.round(d * DETOUR) });
      }
      this.walks.set(a.id, list);
    }
  }

  /**
   * from에서 t 이후 출발해 to에 가장 일찍 도착하는 경로.
   * from·to는 정류장 하나 또는 같은 장소의 여러 정류장 (그중 아무 곳에서나 타고 내릴 수 있다).
   */
  earliest(fromIds: string | string[], toIds: string | string[], t: number): Journey | null {
    const fromSet = new Set([fromIds].flat());
    const toSet = new Set([toIds].flat());
    if ([...fromSet].some((s) => toSet.has(s))) return { dep: t, arr: t, legs: [] };
    type Label = { arr: number; via: { kind: "ride"; c: Connection; board: Connection } | { kind: "walk"; from: string; w: Walk } | null };
    const best = new Map<string, Label>([...fromSet].map((s) => [s, { arr: t, via: null }]));
    const bestTo = () => Math.min(...[...toSet].map((s) => best.get(s)?.arr ?? Infinity));
    const relaxWalks = (stop: string, at: number) => {
      for (const w of this.walks.get(stop) ?? []) {
        if (at + w.min < (best.get(w.to)?.arr ?? Infinity)) best.set(w.to, { arr: at + w.min, via: { kind: "walk", from: stop, w } });
      }
    };
    for (const s of fromSet) relaxWalks(s, t);
    const boarded = new Map<string, Connection>();
    for (const c of this.conns) {
      if (c.dep < t) continue;
      if (c.dep > bestTo()) break;
      const onBoard = boarded.get(c.trip.id);
      const canBoard = (best.get(c.from)?.arr ?? Infinity) <= c.dep;
      if (!onBoard && !canBoard) continue;
      // 같은 편을 걷지 않고 탈 수 있는 정류장이 나오면 그곳에서 타는 것으로 바꾼다 (불필요한 도보 제거)
      const walkedTo = (stop: string) => best.get(stop)?.via?.kind === "walk";
      const board = onBoard && !(canBoard && walkedTo(onBoard.from) && !walkedTo(c.from)) ? onBoard : c;
      if (board !== onBoard) boarded.set(c.trip.id, c);
      const cur = best.get(c.to);
      const sameTripReboard = cur?.via?.kind === "ride" && cur.via.c.trip.id === c.trip.id && cur.via.board !== board && cur.arr === c.arr;
      if (c.arr < (cur?.arr ?? Infinity) || sameTripReboard) {
        best.set(c.to, { arr: c.arr, via: { kind: "ride", c, board } });
        relaxWalks(c.to, c.arr);
      }
    }
    const arr = bestTo();
    if (arr === Infinity) return null;
    // 도착 정류장 중 도보 없이 닿는 곳을 우선
    const to = [...toSet].filter((s) => best.get(s)?.arr === arr).sort((a, b) => Number(best.get(a)?.via?.kind === "walk") - Number(best.get(b)?.via?.kind === "walk"))[0];

    // 거꾸로 따라가며 구간 복원
    const legs: Leg[] = [];
    let cur = to;
    for (let guard = 0; !fromSet.has(cur) && guard < 200; guard++) {
      const l = best.get(cur)!;
      if (!l.via) break;
      if (l.via.kind === "walk") {
        legs.unshift({ kind: "walk", from: l.via.from, to: cur, dep: l.arr - l.via.w.min, arr: l.arr, meters: l.via.w.meters });
        cur = l.via.from;
      } else {
        const { c, board } = l.via;
        legs.unshift({ kind: "ride", trip: c.trip, from: board.from, to: cur, dep: board.dep, arr: c.arr, stops: c.fromIdx - board.fromIdx + 1 });
        cur = board.from;
      }
    }
    // 출발지에서 바로 걷는 구간은 실제 출발 시각을 첫 탑승에 맞춘다
    const first = legs[0];
    if (first?.kind === "walk" && legs[1]) {
      const shift = legs[1].dep - first.arr;
      legs[0] = { ...first, dep: first.dep + shift, arr: first.arr + shift };
    }
    return { dep: legs[0]?.dep ?? t, arr, legs };
  }

  /** to에 arriveBy까지 도착하려면 from에서 늦어도 언제 출발해야 하나 (없으면 null) */
  latestDeparture(fromIds: string | string[], to: string | string[], arriveBy = Infinity): Journey | null {
    const from = [fromIds].flat();
    const walksFrom = from.flatMap((f) => this.walks.get(f) ?? []);
    const near = new Set([...from, ...walksFrom.map((w) => w.to)]);
    const times = [...new Set(this.conns.filter((c) => near.has(c.from)).map((c) => c.dep))].sort((a, b) => b - a);
    for (const dep of times) {
      // 걸어서 가는 정류장에서 타는 경우를 위해 출발 후보를 도보 시간만큼 당겨 본다
      for (const lead of new Set([0, ...walksFrom.map((w) => w.min)])) {
        const j = this.earliest(from, to, dep - lead);
        if (j && j.arr <= arriveBy && j.legs.length) return j;
      }
    }
    return null;
  }
}

export interface PlanStep {
  /** 일정 i번째 장소 → i+1번째 장소 */
  journey: Journey | null;
  /** 이 장소를 늦어도 언제 떠나야 남은 일정을 모두 셔틀로 마칠 수 있나 */
  leaveBy: Journey | null;
}

/**
 * 장소 순서대로 일정 계산.
 * - 앞으로: start에 첫 장소를 출발, 각 장소에서 stay[i]분 머문 뒤 가장 빠른 편으로 이동
 * - 뒤로(막차 기준): 마지막 이동부터 거꾸로, 각 장소를 떠나야 하는 마지막 시각
 */
export function planItinerary(planner: Planner, places: (string | string[])[], start: number, stay: number[]): PlanStep[] {
  const steps: PlanStep[] = [];
  let t = start;
  for (let i = 0; i + 1 < places.length; i++) {
    const j = t === Infinity ? null : planner.earliest(places[i], places[i + 1], t);
    steps.push({ journey: j, leaveBy: null });
    t = j ? j.arr + (stay[i + 1] ?? 0) : Infinity;
  }
  let arriveBy = Infinity;
  for (let i = places.length - 2; i >= 0; i--) {
    const lb = arriveBy === -Infinity ? null : planner.latestDeparture(places[i], places[i + 1], arriveBy);
    steps[i].leaveBy = lb;
    arriveBy = lb ? lb.dep - (stay[i] ?? 0) : -Infinity;
  }
  return steps;
}
