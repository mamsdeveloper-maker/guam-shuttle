import { DONKI_FREE } from "./donki-free";
import { GRS_MALL } from "./grs-mall";
import type { Schematic } from "./types";

export type { Pt, Schematic } from "./types";

/** 셔틀 코드 → 도식 노선도 (없으면 일반 지도로 표시) */
const SCHEMATICS: Record<string, Schematic> = {
  "GRS-MALL": GRS_MALL,
  "DONKI-FREE": DONKI_FREE,
};

export function schematicFor(shuttleCode: string): Schematic | null {
  return SCHEMATICS[shuttleCode] ?? null;
}

/** 요일(0=일 … 6=토)에 맞는 경로로 바꾼 도식. detour=true면 평소와 다른 우회 경로 */
export function schematicOn(sc: Schematic, weekday: number): Schematic & { detour: boolean } {
  const v = sc.variants?.find((x) => x.weekdays.includes(weekday));
  return v ? { ...sc, segments: v.segments, lastBusSegments: v.lastBusSegments ?? [], detour: v.detour ?? false } : { ...sc, detour: false };
}
