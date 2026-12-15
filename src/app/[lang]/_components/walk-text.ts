import type { Leg } from "@/domain/planner/plan";

/** 도보 안내 문구: 같은 장소 안 이동이면 장소 이름으로 */
export function walkText(l: Extract<Leg, { kind: "walk" }>, nameOf: Map<string, string>, labels: { walk: string; walkInPlace: string }): string {
  const from = nameOf.get(l.from) ?? "";
  const to = nameOf.get(l.to) ?? "";
  const min = String(l.arr - l.dep);
  const m = String(l.meters);
  return from === to ? labels.walkInPlace.replace("{place}", from).replace("{min}", min).replace("{m}", m) : labels.walk.replace("{from}", from).replace("{to}", to).replace("{min}", min).replace("{m}", m);
}

