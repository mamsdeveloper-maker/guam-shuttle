/** 정차 순서 조작 (순수 함수). 결과 배열 순서가 곧 sequence 1..n 이다. */

export function moveItem(ids: readonly string[], id: string, delta: -1 | 1): string[] | null {
  const from = ids.indexOf(id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= ids.length) return null;
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function removeItem(ids: readonly string[], id: string): string[] | null {
  return ids.includes(id) ? ids.filter((x) => x !== id) : null;
}

export interface PointRef {
  id: string;
  stopId: string;
  pointType: "BOARDING" | "ALIGHTING" | "BOTH";
}

export type RouteStopPoints =
  | { ok: true; value: { stopId: string; boardingPointId: string | null; alightingPointId: string | null } }
  | { ok: false; error: string };

/**
 * 정차 등록 시 승차·하차 지점 검증 (설계 3.2)
 * - 둘 중 하나는 있어야 한다
 * - 승차 지점은 BOARDING/BOTH, 하차 지점은 ALIGHTING/BOTH
 * - 두 지점은 같은 정류장에 속해야 한다 (DB 복합 FK도 강제)
 */
export function resolveRouteStopPoints(boarding: PointRef | null, alighting: PointRef | null): RouteStopPoints {
  if (!boarding && !alighting) return { ok: false, error: "승차 지점과 하차 지점 중 하나 이상을 선택하세요." };
  if (boarding && boarding.pointType === "ALIGHTING") return { ok: false, error: "하차 전용 지점은 승차 지점으로 쓸 수 없습니다." };
  if (alighting && alighting.pointType === "BOARDING") return { ok: false, error: "승차 전용 지점은 하차 지점으로 쓸 수 없습니다." };
  if (boarding && alighting && boarding.stopId !== alighting.stopId) {
    return { ok: false, error: "승차 지점과 하차 지점은 같은 정류장에 있어야 합니다." };
  }
  return {
    ok: true,
    value: {
      stopId: (boarding ?? alighting)!.stopId,
      boardingPointId: boarding?.id ?? null,
      alightingPointId: alighting?.id ?? null,
    },
  };
}
