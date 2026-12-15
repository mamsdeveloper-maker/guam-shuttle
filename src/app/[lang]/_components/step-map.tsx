"use client";

import { useMemo, useState } from "react";
import type { Journey, Leg } from "@/domain/planner/plan";
import { formatServiceMinutes, weekdayOf, type ServiceDate } from "@/domain/time/guam-time";
import { schematicFor, schematicOn, type Schematic } from "@/lib/schematics";
import { combinedSchematic } from "@/lib/schematics/combined";
import { SchematicMap, type MapOverlay, type SchematicStop } from "./schematic-map";

const hhmm = (m: number) => formatServiceMinutes(Math.round(m)).text;
const NO_BUSES: never[] = [];
const NO_LAST = new Set<number>();
const FALLBACK = "#0f766e";
const ALL = "ALL";

type Ride = Extract<Leg, { kind: "ride" }>;
type Walk = Extract<Leg, { kind: "walk" }>;

/** 승차 구간이 지나는 정차 정류장 코드 순서 */
function callCodes(l: Ride): string[] {
  const i = l.trip.calls.findIndex((c) => c.stopId === l.from && c.min === l.dep);
  return i < 0 ? [l.from, l.to] : l.trip.calls.slice(i, i + l.stops + 1).map((c) => c.stopId);
}

export interface StepMapLabels {
  boardAt: string;
  alightAt: string;
  walkLegend: string;
  walkMark: string;
  allRoute: string;
  zoomIn: string;
  zoomOut: string;
  fitRoute: string;
  resetView: string;
  mapTitle: string;
}

/** 일정 한 구간의 이동 경로를 도식 노선도 위에 표시: 전체 경로 한 장 + 셔틀별 지도 */
export function StepMap({ journey, date, nameOf, placeKey, placeStops, labels }: {
  journey: Journey;
  date: ServiceDate;
  /** 정류장 코드 → 같은 장소끼리 통일한 이름 */
  nameOf: Map<string, string>;
  /** 정류장 코드 → 장소 id */
  placeKey: (code: string) => string;
  /** 정류장 코드 → 같은 장소의 모든 정류장 코드 */
  placeStops: (code: string) => string[];
  labels: StepMapLabels;
}) {
  const rides = journey.legs.filter((l): l is Ride => l.kind === "ride");
  const walks = journey.legs.filter((l): l is Walk => l.kind === "walk");
  const shuttles = [...new Map(rides.filter((l) => schematicFor(l.trip.shuttle.code)).map((l) => [l.trip.shuttle.code, l.trip.shuttle])).values()];
  const tabs = shuttles.length >= 2 ? [ALL, ...shuttles.map((s) => s.code)] : shuttles.map((s) => s.code);
  const [sel, setSel] = useState(0);
  const tab = tabs[Math.min(sel, tabs.length - 1)];
  const weekday = weekdayOf(date);

  const view = useMemo(() => {
    if (!tab) return null;
    const all = tab === ALL;
    const base: Schematic | null = all ? null : schematicFor(tab);
    if (!all && !base) return null;
    const sc: Schematic = all ? combinedSchematic(weekday, nameOf, placeKey) : schematicOn(base!, weekday);
    const mine = all ? rides.filter((l) => schematicFor(l.trip.shuttle.code)) : rides.filter((l) => l.trip.shuttle.code === tab);
    // 이 지도에 없는 정류장은 같은 장소의 다른 정류장 위치로 대신한다
    const resolve = (code: string) => (sc.stops[code] ? code : placeStops(code).find((c) => sc.stops[c]));
    const lines: [string, string][] = [];
    const walkMarks: MapOverlay["marks"] = [];
    for (const w of walks) {
      const a = resolve(w.from);
      const b = resolve(w.to);
      if (a && b && a !== b) lines.push([a, b]);
      const at = a ?? b;
      if (at) walkMarks.push({ code: at, kind: "walk", text: labels.walkMark.replace("{min}", String(Math.round(w.arr - w.dep))) });
    }
    const overlay: MapOverlay = {
      rides: mine.map((l) => ({ codes: callCodes(l), color: l.trip.shuttle.color ?? FALLBACK })),
      walks: lines,
      marks: [
        ...mine.flatMap((l) => [
          { code: l.from, text: `${labels.boardAt} ${hhmm(l.dep)}`, kind: "board" as const },
          { code: l.to, text: `${labels.alightAt} ${hhmm(l.arr)}`, kind: "alight" as const },
        ]),
        ...walkMarks,
      ],
    };
    const stops: SchematicStop[] = Object.keys(sc.stops).map((c) => ({ code: c, name: nameOf.get(c) ?? c }));
    return { sc, overlay, stops, color: all ? "#475569" : (shuttles.find((s) => s.code === tab)?.color ?? FALLBACK) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, journey, weekday, nameOf, labels]);

  if (!view) return null;
  const hasWalk = walks.length > 0;
  return (
    <div className="mt-3">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-slate-600">🗺️ {labels.mapTitle}</span>
        {tabs.length > 1 && tabs.map((t, i) => {
          const s = shuttles.find((x) => x.code === t);
          const on = i === Math.min(sel, tabs.length - 1);
          return (
            <button key={t} type="button" onClick={() => setSel(i)} aria-pressed={on}
              className={`min-h-8 rounded-full px-3 font-medium ${on ? "bg-teal-100 font-bold text-teal-800 ring-1 ring-teal-300" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
              style={on && s ? { background: s.color ?? FALLBACK } : undefined}>
              {s ? s.name : labels.allRoute}
            </button>
          );
        })}
        {tabs.length === 1 && <span className="rounded-full px-2 py-0.5 font-semibold text-slate-800" style={{ background: `${view.color}2e`, boxShadow: `inset 0 0 0 1.5px ${view.color}88` }}>{shuttles[0].name}</span>}
        {hasWalk && <span className="inline-flex items-center gap-1 font-medium text-cyan-800"><span aria-hidden className="inline-block w-6 border-t-[3px] border-dotted border-cyan-700" />{labels.walkLegend}</span>}
      </div>
      <SchematicMap schematic={view.sc} stops={view.stops} buses={NO_BUSES} trips={[]} lastTrips={NO_LAST} color={view.color} animMs={0} overlay={view.overlay} zoomLabels={labels} />
    </div>
  );
}
