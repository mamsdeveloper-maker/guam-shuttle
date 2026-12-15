import type { PlannerStop } from "./plan";

/**
 * 셔틀마다 따로 등록된 같은 장소의 정류장을 하나의 "장소"로 묶는다.
 * 예) "Pacific Islands Club"(Red Shuttle) + "Pacific Islands Club (PIC)"(돈키 셔틀)
 *
 * 묶는 조건 (둘 다 만족):
 *  - 직선거리 MAX_PLACE_M 이내
 *  - 이름에 공통 핵심 단어가 있음 (guam·hotel 같은 흔한 단어 제외)
 * 가깝기만 하고 이름이 다른 곳(JP Superstore ↔ Dusit Place)은 묶지 않는다.
 */
export interface Place {
  /** 대표 정류장 코드 */
  id: string;
  name: string;
  stopIds: string[];
}

export const MAX_PLACE_M = 250;
const COMMON = new Set(["guam", "hotel", "resort", "the", "of", "and", "place", "mall", "center", "centre", "tower", "club", "bay", "shopping", "store"]);

function tokens(name: string): Set<string> {
  return new Set(name.toLowerCase().split(/[^a-z0-9가-힣]+/).filter((w) => w.length >= 2 && !COMMON.has(w)));
}

function distanceM(a: PlannerStop, b: PlannerStop): number {
  if (a.lat === null || a.lng === null || b.lat === null || b.lng === null) return Infinity;
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

function samePlace(a: PlannerStop, b: PlannerStop): boolean {
  if (distanceM(a, b) > MAX_PLACE_M) return false;
  const ta = tokens(a.name);
  return [...tokens(b.name)].some((w) => ta.has(w));
}

export function groupPlaces(stops: PlannerStop[]): Place[] {
  const parent = new Map(stops.map((s) => [s.id, s.id]));
  const find = (id: string): string => (parent.get(id) === id ? id : find(parent.get(id)!));
  for (let i = 0; i < stops.length; i++)
    for (let j = i + 1; j < stops.length; j++)
      if (samePlace(stops[i], stops[j])) parent.set(find(stops[j].id), find(stops[i].id));

  const groups = new Map<string, PlannerStop[]>();
  for (const s of stops) groups.set(find(s.id), [...(groups.get(find(s.id)) ?? []), s]);
  return [...groups.values()]
    .map((g) => {
      // 이름은 괄호 없는 짧은 쪽을 대표로
      const main = [...g].sort((a, b) => a.name.replace(/\s*\(.*\)/, "").length - b.name.replace(/\s*\(.*\)/, "").length || a.name.length - b.name.length)[0];
      return { id: main.id, name: main.name.replace(/\s*\(.*\)/, "") || main.name, stopIds: g.map((s) => s.id).sort() };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
