import { DONKI_FREE } from "./donki-free";
import { GRS_MALL } from "./grs-mall";
import { labelBox, overlap, segmentInside, type Box } from "./mark-layout";
import { schematicOn } from "./index";
import type { Pt, Schematic } from "./types";

type StopDef = Schematic["stops"][string];

/**
 * 돈키 도식은 쇼핑몰 도식과 같은 좌표계(북쪽만 늘림)라서 두 노선을 한 장에 겹쳐 그릴 수 있다.
 * 정류장 번호는 노선마다 달라 겹치므로 비우고, 이름은 같은 장소끼리 한 번만 쓴다.
 * 이름 자리는 겹치지 않게 자동으로 정한다.
 */
export function combinedSchematic(weekday: number, names: Map<string, string>, placeOf: (code: string) => string): Schematic {
  const a = schematicOn(GRS_MALL, weekday);
  const b = schematicOn(DONKI_FREE, weekday);
  const codes = [...new Set([...Object.keys(b.stops), ...Object.keys(a.stops)])];
  const pos = (c: string): StopDef => (b.stops[c] ?? a.stops[c]);

  const circles: Box[] = codes.map((c) => ({ x0: pos(c).x - 22, y0: pos(c).y - 22, x1: pos(c).x + 22, y1: pos(c).y + 22 }));
  const placed: Box[] = [];
  const seenPlace = new Set<string>();
  const minY = DONKI_FREE.minY ?? 0;
  const stops: Schematic["stops"] = {};

  for (const code of codes) {
    const p = pos(code);
    const name = names.get(code) ?? code;
    const place = placeOf(code);
    if (seenPlace.has(place)) {
      stops[code] = { x: p.x, y: p.y, label: "", anchor: "below", hideLabel: true };
      continue;
    }
    seenPlace.add(place);
    // 후보: 바로 옆 4방향 → 선으로 잇는 먼 자리 (오른쪽·왼쪽 위아래)
    const near: StopDef[] = (["below", "above", "right", "left"] as const).map((anchor) => ({ ...p, label: "", anchor }));
    const far: StopDef[] = [];
    for (const k of [-110, 110, -170, 170, -230, 230]) {
      far.push({ ...p, label: "", anchor: "right", labelAt: [p.x + 90, p.y + k] });
      far.push({ ...p, label: "", anchor: "left", labelAt: [p.x - 90, p.y + k] });
    }
    let best: { score: number; def: StopDef; box: Box } | null = null;
    for (const def of [...near, ...far]) {
      const box = labelBox(def, name);
      let score = 0;
      circles.forEach((o, i) => { score += overlap(box, o); if (def.labelAt && codes[i] !== code) score += segmentInside(p.x, p.y, def.labelAt[0], def.labelAt[1], o) * 200; });
      for (const o of placed) { score += overlap(box, { x0: o.x0 - 4, y0: o.y0 - 2, x1: o.x1 + 4, y1: o.y1 + 2 }) * 3; if (def.labelAt) score += segmentInside(p.x, p.y, def.labelAt[0], def.labelAt[1], o) * 200; }
      score += (Math.max(0, -box.x0) + Math.max(0, box.x1 - DONKI_FREE.width) + Math.max(0, minY - box.y0) + Math.max(0, box.y1 - (minY + DONKI_FREE.height))) * 500;
      if (def.labelAt) score += 40; // 같은 조건이면 가까운 자리 우선
      if (!best || score < best.score) best = { score, def, box };
      if (score === 40 && def.labelAt) break;
      if (score === 0) break;
    }
    placed.push(best!.box);
    stops[code] = best!.def;
  }

  const segments: Record<string, Pt[]> = { ...a.segments, ...b.segments };
  return { ...DONKI_FREE, compact: true, stops, segments, roads: DONKI_FREE.roads, lastBusSegments: [], variants: undefined };
}
