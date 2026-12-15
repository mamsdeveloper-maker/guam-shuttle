"use client";

import { useEffect, useMemo, useState } from "react";
import { locateBuses, nextDeparture } from "@/domain/timetable/bus-position";
import { addDays, formatServiceMinutes, toGuamLocal, weekdayOf } from "@/domain/time/guam-time";
import type { PublicTripGroup } from "@/lib/data/public";
import { schematicOn, type Schematic } from "@/lib/schematics";
import { RouteMap, type MapStop } from "./route-map";
import { SchematicMap } from "./schematic-map";

export interface BusTrackerLabels {
  title: string;
  none: string;
  next: string;
  atStop: string;
  note: string;
  play: string;
  stop: string;
  simulating: string;
  skip: string;
  terminal: string;
  tripLabel: string;
  moving: string;
  noteSchematic: string;
  detour: string;
  openMap: string;
  guamTime: string;
}

/** 시뮬레이션: 실제 1초에 서비스 시간 3분 */
const SIM_MIN_PER_SEC = 3;
const TICK_MS = 250;

function runsOn(g: PublicTripGroup, date: string): boolean {
  if (date < g.startDate || date > g.endDate) return false;
  const ex = g.exceptions.find((e) => e.date === date);
  if (ex) return ex.runs;
  return g.weekdays.includes(weekdayOf(date));
}

function nowGuam() {
  const d = new Date();
  const { date, minutes } = toGuamLocal(d);
  return { date, min: minutes + d.getSeconds() / 60 + d.getMilliseconds() / 60000 };
}

function hhmm(min: number) {
  return formatServiceMinutes(Math.floor(min)).text;
}

export function BusTracker({ points, groups, groupLabels, color, labels, schematic }: {
  points: (Omit<MapStop, "lat" | "lng"> & { code: string; lat: number | null; lng: number | null })[];
  groups: PublicTripGroup[];
  /** groups와 같은 순서의 요일 이름 (예: "월~토") */
  groupLabels: string[];
  color: string;
  labels: BusTrackerLabels;
  schematic: Schematic | null;
}) {
  const [clock, setClock] = useState<{ date: string; min: number } | null>(null);
  const [sim, setSim] = useState<{ min: number; trips: (number | null)[][]; weekday: number } | null>(null);
  const [groupIdx, setGroupIdx] = useState(() => Math.max(0, groups.findIndex((g) => g.runsToday)));
  const [pick, setPick] = useState(0);
  const stops = useMemo(() => points.map((p) => p.name), [points]);

  useEffect(() => {
    const tick = () => setClock(nowGuam());
    tick();
    const id = setInterval(tick, TICK_MS * 4);
    return () => clearInterval(id);
  }, []);

  // 오늘 운행 편 (+ 전날 자정 넘긴 편은 +1440분 축으로)
  const today = useMemo(() => {
    if (!clock) return null;
    const yesterday = addDays(clock.date, -1);
    const todays = groups.filter((g) => runsOn(g, clock.date)).flatMap((g) => g.trips);
    const carry = groups.filter((g) => runsOn(g, yesterday)).flatMap((g) => g.trips)
      .filter((t) => t.some((m) => m !== null && m >= 1440))
      .map((t) => t.map((m) => (m === null ? null : m - 1440)));
    return [...todays, ...carry];
  }, [clock, groups]);

  const simTrips = sim?.trips;
  useEffect(() => {
    if (!simTrips) return;
    const end = Math.max(...simTrips.flat().filter((m): m is number => m !== null));
    const id = setInterval(() => {
      setSim((s) => {
        if (!s) return s;
        const min = s.min + (SIM_MIN_PER_SEC * TICK_MS) / 1000;
        return min > end + 1 ? null : { ...s, min };
      });
    }, TICK_MS);
    return () => clearInterval(id);
  }, [simTrips]);

  if (!clock || !today) return <div className="h-80 sm:h-96" aria-hidden />;

  const trips = sim ? sim.trips : today;
  const min = sim ? sim.min : clock.min;
  const buses = locateBuses(trips, min);
  const next = nextDeparture(trips, min);

  // 미리보기 후보: 오늘 운행 편(없으면 전체), 첫 출발 순
  const group = groups[groupIdx];
  const pool = (group ? group.trips : today)
    .filter((t) => firstOf(t) >= 0 && firstOf(t) !== Infinity)
    .sort((a, b) => firstOf(a) - firstOf(b));
  const startSim = () => {
    const trip = pool[Math.min(pick, pool.length - 1)];
    if (!trip) return;
    setSim({ min: firstOf(trip) - 1, trips: [trip], weekday: group?.weekdays[0] ?? weekdayOf(clock.date) });
  };

  // 운행 중인 편이 서지 않는 정류장 (모든 운행 편이 건너뛰는 곳만)
  const active = buses.map((b) => trips[b.trip]);
  const skipped = (i: number) => active.length > 0 && active.every((t) => t[i] === null);
  const terminalOf = (t: (number | null)[]) => lastIndex(t);
  // 각 요일 그룹의 마지막 회차 = 막차 (보라색)
  const lastOfGroups = new Set(groups.map((g) => g.trips.reduce((a, b) => (firstOf(b) > firstOf(a) ? b : a), g.trips[0])));
  const lastTrips = new Set(trips.flatMap((t, i) => (lastOfGroups.has(t) ? [i] : [])));
  const sc = schematic ? schematicOn(schematic, sim ? sim.weekday : weekdayOf(clock.date)) : null;

  return (
    <section aria-label={labels.title} className="mt-3 rounded-lg border border-teal-100 bg-teal-50/50 p-3">
      <h4 className="text-sm font-semibold text-teal-900">
        🚌 {labels.title}
        <span className="ml-2 font-mono text-xs font-normal text-slate-600">{labels.guamTime.replace("{time}", hhmm(min))}{sim && ` · ${labels.simulating}`}</span>
      </h4>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {!sim && groups.length > 1 && (
          <div role="group" className="flex gap-1 rounded-full bg-sky-100 p-1 text-xs">
            {groups.map((g, i) => (
              <button key={i} type="button" aria-pressed={i === groupIdx}
                onClick={() => { setGroupIdx(i); setPick(0); }}
                className={`min-h-8 rounded-full px-4 transition ${i === groupIdx ? "bg-white font-bold text-teal-800 shadow-sm ring-1 ring-teal-300" : "text-sky-900/70 hover:bg-white/60"}`}>
                {groupLabels[i] ?? i + 1}
              </button>
            ))}
          </div>
        )}
        {!sim && pool.length > 1 && (
          <select
            value={pick}
            onChange={(e) => setPick(Number(e.target.value))}
            aria-label={labels.play}
            className="min-h-9 rounded-xl border border-teal-200 bg-white px-2 text-xs"
          >
            {pool.map((t, i) => (
              <option key={i} value={i}>
                {labels.tripLabel.replace("{n}", String(i + 1)).replace("{time}", hhmm(firstOf(t))).replace("{end}", stops[terminalOf(t)])}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          onClick={() => (sim ? setSim(null) : startSim())}
          className="min-h-9 rounded-xl border border-teal-200 bg-white px-3 text-xs font-medium text-teal-800 hover:bg-teal-50"
        >
          {sim ? labels.stop : labels.play}
        </button>
      </div>

      <div className="mt-3">
        {sc ? (
          <SchematicMap schematic={sc} stops={points} buses={buses} trips={trips} lastTrips={lastTrips} color={color} animMs={sim ? TICK_MS : 1000} />
        ) : (
          <RouteMap
            stops={points as MapStop[]}
            buses={buses.map((b) => ({ key: b.trip, x: b.x }))}
            skipped={new Set(stops.flatMap((_, i) => (skipped(i) ? [i] : [])))}
            terminal={new Set(active.flatMap((t) => (terminalOf(t) < stops.length - 1 ? [terminalOf(t)] : [])))}
            color={color}
            animMs={sim ? TICK_MS : 1000}
            openMapLabel={labels.openMap}
          />
        )}
      </div>

      <p className="text-xs text-slate-700" aria-live="polite">
        {buses.length
          ? buses.map((b) => {
              const t = trips[b.trip];
              const end = terminalOf(t) < stops.length - 1 ? ` (${labels.terminal}: ${stops[terminalOf(t)]})` : "";
              return (b.atStop !== null ? labels.atStop.replace("{stop}", stops[b.atStop]) : labels.moving) + end;
            }).join(" · ")
          : next !== null
            ? labels.next.replace("{time}", hhmm(next))
            : labels.none}
      </p>
      {sc?.detour && <p className="mt-1 text-xs font-medium text-rose-700">⚠ {labels.detour}</p>}
      <p className="mt-1 text-[11px] text-slate-500">{schematic ? labels.noteSchematic : labels.note}</p>
    </section>
  );
}

function firstOf(t: (number | null)[]): number {
  return t.find((m) => m !== null) ?? Infinity;
}

function lastIndex(t: (number | null)[]): number {
  for (let i = t.length - 1; i >= 0; i--) if (t[i] !== null) return i;
  return 0;
}
