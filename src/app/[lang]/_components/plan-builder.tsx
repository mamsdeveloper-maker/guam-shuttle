"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Planner, planItinerary, type Journey, type Leg } from "@/domain/planner/plan";
import { groupPlaces } from "@/domain/planner/places";
import { formatServiceMinutes } from "@/domain/time/guam-time";
import type { PlannerData } from "@/lib/data/planner";
import { ServiceTime } from "./service-time";
import { StepMap } from "./step-map";
import { ItineraryTimeline } from "./itinerary-timeline";
import { walkText } from "./walk-text";

export interface PlanLabels {
  date: string;
  start: string;
  place: string;
  addPlace: string;
  remove: string;
  stay: string;
  minutes: string;
  examples: string;
  exampleCombo: string;
  exampleLast: string;
  choose: string;
  ride: string;
  stopsCount: string;
  walk: string;
  arrive: string;
  leaveBy: string;
  leaveByHint: string;
  noTrip: string;
  noService: string;
  missLast: string;
  noTrips: string;
  sameStop: string;
  boardAt: string;
  alightAt: string;
  walkLegend: string;
  mapTitle: string;
  noMap: string;
  jcbFree: string;
  allRoute: string;
  zoomIn: string;
  zoomOut: string;
  fitRoute: string;
  resetView: string;
  walkMark: string;
  walkInPlace: string;
  summary: string;
  summaryHint: string;
  placeN: string;
  departAt: string;
  arriveAt: string;
  rideLine: string;
  samePlace: string;
  gap: string;
  transfer: string;
}

const EXAMPLES: Record<"combo" | "last", string[]> = {
  // 병행하기: 두 셔틀을 갈아타며
  combo: ["GRS-22", "GRS-04", "VOD-00"],
  // 막차 타기: 마지막에 숙소로 돌아오기
  last: ["GRS-08", "GRS-25", "GRS-04", "GRS-08"],
};

const hhmm = (m: number) => formatServiceMinutes(Math.round(m)).text;

export function PlanBuilder({ lang, data, today, nowMin, labels, nextDayLabel }: {
  lang: string;
  data: PlannerData;
  today: string;
  nowMin: number;
  labels: PlanLabels;
  nextDayLabel: string;
}) {
  const router = useRouter();
  const planner = useMemo(() => new Planner(data.stops, data.trips), [data]);
  // 같은 장소의 셔틀별 정류장을 하나로 묶은 선택지
  const placeList = useMemo(() => groupPlaces(data.stops), [data.stops]);
  const placeOf = useMemo(() => new Map(placeList.map((p) => [p.id, p])), [placeList]);
  const placeOfStop = (stopId: string) => placeList.find((p) => p.stopIds.includes(stopId));
  // 화면에 나오는 정류장 이름은 장소 이름으로 통일 (셔틀마다 다르게 등록된 이름을 그대로 보이지 않는다)
  const nameOf = useMemo(() => new Map(data.stops.map((s) => [s.id, placeList.find((p) => p.stopIds.includes(s.id))?.name ?? s.name])), [data.stops, placeList]);
  const [places, setPlaces] = useState<string[]>(["", ""]);
  const [stays, setStays] = useState<number[]>([0, 60]);
  const [start, setStart] = useState(() => hhmm(data.date === today ? Math.ceil(nowMin / 5) * 5 : 600));

  const startMin = (() => {
    const [h, m] = start.split(":").map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : 600;
  })();
  const chosen = places.filter(Boolean);
  const ready = chosen.length >= 2 && chosen.length === places.length;
  const steps = ready ? planItinerary(planner, places.map((id) => placeOf.get(id)?.stopIds ?? [id]), startMin, stays) : [];
  const placeName = (id: string) => placeOf.get(id)?.name ?? nameOf.get(id) ?? id;

  const setPlace = (i: number, v: string) => setPlaces((p) => p.map((x, j) => (j === i ? v : x)));
  const setStay = (i: number, v: number) => setStays((s) => s.map((x, j) => (j === i ? v : x)));
  const add = () => { setPlaces((p) => [...p, ""]); setStays((s) => [...s, 60]); };
  const remove = (i: number) => { setPlaces((p) => p.filter((_, j) => j !== i)); setStays((s) => s.filter((_, j) => j !== i)); };
  const example = (k: keyof typeof EXAMPLES) => {
    const ids = EXAMPLES[k].map((id) => placeOfStop(id)?.id).filter((id): id is string => !!id);
    if (ids.length !== EXAMPLES[k].length) return;
    setPlaces(ids);
    setStays(ids.map((_, i) => (i === 0 ? 0 : 60)));
  };
  const hasExample = (k: keyof typeof EXAMPLES) => EXAMPLES[k].every((id) => nameOf.has(id));

  if (!data.trips.length) return <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">{labels.noTrips}</p>;

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-wrap gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            {labels.date}
            <input type="date" value={data.date} min={today}
              onChange={(e) => e.target.value && router.push(`/${lang}/plan?date=${e.target.value}`)}
              className="min-h-10 rounded-md border border-slate-300 px-2 text-sm" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            {labels.start}
            <input type="time" value={start} step={300} onChange={(e) => setStart(e.target.value)}
              className="min-h-10 rounded-md border border-slate-300 px-2 text-sm" />
          </label>
        </div>

        {(hasExample("combo") || hasExample("last")) && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">{labels.examples}</span>
            {hasExample("combo") && <button type="button" onClick={() => example("combo")} className="min-h-8 rounded-full bg-slate-100 px-3 font-medium text-slate-700 hover:bg-slate-200">{labels.exampleCombo}</button>}
            {hasExample("last") && <button type="button" onClick={() => example("last")} className="min-h-8 rounded-full bg-slate-100 px-3 font-medium text-slate-700 hover:bg-slate-200">{labels.exampleLast}</button>}
          </div>
        )}

        <ol className="flex flex-col gap-2">
          {places.map((p, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-800 ring-2 ring-teal-300">{i + 1}</span>
              <select value={p} onChange={(e) => setPlace(i, e.target.value)} aria-label={`${labels.place} ${i + 1}`}
                className="min-h-10 min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 text-sm">
                <option value="">{labels.choose}</option>
                {placeList.map((pl) => <option key={pl.id} value={pl.id}>{pl.name}</option>)}
              </select>
              {i > 0 && i < places.length - 1 && (
                <label className="flex items-center gap-1 text-xs text-slate-600">
                  {labels.stay}
                  <input type="number" min={0} max={600} step={10} value={stays[i]} onChange={(e) => setStay(i, Math.max(0, Number(e.target.value) || 0))}
                    className="min-h-10 w-16 rounded-md border border-slate-300 px-2 text-sm" />
                  {labels.minutes}
                </label>
              )}
              {places.length > 2 && (
                <button type="button" onClick={() => remove(i)} aria-label={labels.remove} className="min-h-10 px-2 text-slate-400 hover:text-red-600">✕</button>
              )}
            </li>
          ))}
        </ol>
        <button type="button" onClick={add} className="min-h-10 w-fit rounded-md border border-dashed border-slate-300 px-3 text-sm text-slate-600 hover:border-teal-500 hover:text-teal-700">
          + {labels.addPlace}
        </button>
      </section>

      {ready && <ItineraryTimeline steps={steps} nameOf={nameOf} placeName={(i) => placeName(places[i])} labels={labels} nextDayLabel={nextDayLabel} />}

      {ready && (
        <ol className="flex flex-col gap-3">
          {steps.map((s, i) => (
            <li key={i} className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <p className="font-semibold">
                {placeName(places[i])} <span className="text-slate-400">→</span> {placeName(places[i + 1])}
              </p>
              {s.journey ? (
                <>
                  <JourneyView j={s.journey} nameOf={nameOf} labels={labels} nextDayLabel={nextDayLabel} />
                  <StepMap journey={s.journey} date={data.date} nameOf={nameOf} placeKey={(c) => placeOfStop(c)?.id ?? c} placeStops={(c) => placeOfStop(c)?.stopIds ?? [c]} labels={labels} />
                  <p className="mt-2 text-sm text-slate-700">
                    {labels.arrive.replace("{time}", hhmm(s.journey.arr))}
                    {i + 1 < places.length - 1 && stays[i + 1] > 0 && ` · ${labels.stay} ${stays[i + 1]}${labels.minutes}`}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-red-700">{labels.noTrip}</p>
              )}
              {s.leaveBy ? (
                <div className={`mt-3 rounded-lg px-3 py-2 text-sm ${s.journey && s.journey.dep > s.leaveBy.dep ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}>
                  <p className="font-semibold">
                    ⏰ {labels.leaveBy.replace("{time}", hhmm(s.leaveBy.dep)).replace("{place}", placeName(places[i]))}
                  </p>
                  <p className="text-xs">{describe(s.leaveBy, nameOf)}</p>
                  {s.journey && s.journey.dep > s.leaveBy.dep && <p className="mt-1 text-xs font-semibold">{labels.missLast}</p>}
                  {i < steps.length - 1 && <p className="mt-1 text-[11px] opacity-80">{labels.leaveByHint}</p>}
                </div>
              ) : (
                <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">{labels.noService}</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function describe(j: Journey, nameOf: Map<string, string>): string {
  return j.legs
    .filter((l): l is Extract<Leg, { kind: "ride" }> => l.kind === "ride")
    .map((l) => `${l.trip.shuttle.name} ${hhmm(l.dep)} ${nameOf.get(l.from)} → ${hhmm(l.arr)} ${nameOf.get(l.to)}`)
    .join(" / ");
}

function JourneyView({ j, nameOf, labels, nextDayLabel }: { j: Journey; nameOf: Map<string, string>; labels: PlanLabels; nextDayLabel: string }) {
  return (
    <ol className="mt-2 flex flex-col gap-1.5">
      {j.legs.map((l, k) => {
        const prev = j.legs[k - 1];
        // 같은 셔틀을 같은 정류장에서 이어 타는 경우 (순환 노선 종점 → 다음 편)
        const cont = l.kind === "ride" && prev?.kind === "ride" && prev.trip.shuttle.code === l.trip.shuttle.code && prev.to === l.from;
        return l.kind === "ride" ? (
          <li key={k} className="flex gap-2 text-sm">
            <span aria-hidden className="mt-1 w-1.5 shrink-0 self-stretch rounded-full" style={{ background: l.trip.shuttle.color ?? "#0f766e" }} />
            <div>
              <p className="font-medium">
                {labels.ride.replace("{shuttle}", l.trip.shuttle.name)}
                {l.trip.shuttle.jcbFree && <span className="ml-1.5 inline-flex items-center gap-1 rounded-full border border-red-600 bg-white px-2 py-0.5 align-middle text-[11px] font-semibold leading-none text-red-700"><span aria-hidden className="inline-block -translate-y-[1px] leading-none">💳</span>{labels.jcbFree}</span>}
                {cont && <span className="ml-1 text-xs font-normal text-slate-500">({labels.sameStop})</span>}
              </p>
              <p className="text-slate-700">
                <ServiceTime minutes={l.dep} nextDayLabel={nextDayLabel} /> {nameOf.get(l.from)}
                <span className="text-slate-400"> → </span>
                <ServiceTime minutes={l.arr} nextDayLabel={nextDayLabel} /> {nameOf.get(l.to)}
                <span className="ml-1 text-xs text-slate-500">{labels.stopsCount.replace("{n}", String(l.stops))}</span>
              </p>
            </div>
          </li>
        ) : (
          <li key={k} className="flex gap-2 text-sm">
            <span aria-hidden className="w-1.5 shrink-0 self-stretch rounded-full" style={{ backgroundImage: "repeating-linear-gradient(to bottom, #0e7490 0 3px, transparent 3px 7px)" }} />
            <p className="rounded-lg bg-cyan-50 px-2.5 py-1.5 font-medium text-cyan-900 ring-1 ring-cyan-200">
              🚶 {walkText(l, nameOf, labels)}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
