import { Fragment } from "react";
import type { PlanStep } from "@/domain/planner/plan";
import { buildTimeline } from "@/domain/planner/timeline";
import { ServiceTime } from "./service-time";
import { walkText } from "./walk-text";

export interface TimelineLabels {
  summary: string;
  summaryHint: string;
  placeN: string;
  departAt: string;
  arriveAt: string;
  rideLine: string;
  samePlace: string;
  gap: string;
  transfer: string;
  jcbFree: string;
  walk: string;
  walkInPlace: string;
  sameStop: string;
}

const FALLBACK = "#0f766e";

/** 여러 셔틀을 갈아타는 전체 일정을 한 줄(시각 · 정류장 · 이동)로 이어서 보여 주는 안내 표 */
export function ItineraryTimeline({ steps, nameOf, placeName, labels, nextDayLabel }: {
  steps: PlanStep[];
  nameOf: Map<string, string>;
  /** i번째 장소의 표시 이름 */
  placeName: (i: number) => string;
  labels: TimelineLabels;
  nextDayLabel: string;
}) {
  const items = buildTimeline(steps);
  if (!items.length) return null;
  const shuttles = [...new Map(items.flatMap((it) => (it.kind === "ride" ? [[it.leg.trip.shuttle.code, it.leg.trip.shuttle] as const] : []))).values()];

  return (
    <section aria-label={labels.summary} className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="text-base font-bold">{labels.summary}</h2>
        {shuttles.map((s) => (
          <span key={s.code} className="rounded-full px-2 py-0.5 text-xs font-semibold text-slate-800" style={{ background: `${s.color ?? FALLBACK}2e`, boxShadow: `inset 0 0 0 1.5px ${s.color ?? FALLBACK}88` }}>{s.name}</span>
        ))}
      </div>
      <p className="mb-3 text-xs text-slate-500">{labels.summaryHint}</p>

      <ol className="grid grid-cols-[4.75rem_1.25rem_1fr] gap-x-2">
        {items.map((it, k) => {
          if (it.kind === "node") {
            const place = it.placeIdx !== undefined;
            const showDep = it.dep !== undefined && it.dep !== it.arr;
            return (
              <Fragment key={k}>
                <li className="contents">
                  <div className="py-1 text-right text-sm leading-tight">
                    {it.arr !== undefined && <p className={place ? "font-bold text-slate-900" : "text-slate-600"}><ServiceTime minutes={it.arr} nextDayLabel={nextDayLabel} /></p>}
                    {showDep && (
                      <p className={it.arr !== undefined ? "text-xs text-slate-500" : "font-bold text-slate-900"}>
                        {labels.departAt.split("{time}")[0]}<ServiceTime minutes={it.dep!} nextDayLabel={nextDayLabel} />{labels.departAt.split("{time}")[1]}
                      </p>
                    )}
                  </div>
                  <div className="relative flex justify-center">
                    <span aria-hidden className={`mt-1.5 rounded-full ${place ? "h-4 w-4 bg-teal-400 ring-4 ring-teal-100" : "h-3 w-3 border-2 border-slate-400 bg-white"}`} />
                  </div>
                  <div className="pb-1 pt-0.5">
                    <p className={`text-sm ${place ? "font-bold" : "text-slate-700"}`}>
                      {place && <span className="mr-1.5 rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-800">{labels.placeN.replace("{n}", String(it.placeIdx! + 1))}</span>}
                      {nameOf.get(it.stopId) ?? it.stopId}
                    </p>
                    {place && !(nameOf.get(it.stopId) ?? "").startsWith(placeName(it.placeIdx!)) && <p className="text-xs text-slate-500">{placeName(it.placeIdx!)}</p>}
                    {!place && it.arr !== undefined && it.dep !== undefined && <p className="text-xs text-slate-500">{labels.transfer}</p>}
                  </div>
                </li>
              </Fragment>
            );
          }
          // 이동 구간: 가운데 세로선을 셔틀 색으로 이어 그린다
          const color = it.kind === "ride" ? it.leg.trip.shuttle.color ?? FALLBACK : it.kind === "walk" ? "#0e7490" : "#94a3b8";
          return (
            <li key={k} className="contents">
              <div />
              <div className="flex justify-center">
                <span aria-hidden className="w-1.5 rounded-full" style={it.kind === "ride" ? { background: color } : { backgroundImage: `repeating-linear-gradient(to bottom, ${color} 0 3px, transparent 3px 8px)` }} />
              </div>
              <div className="py-2 text-xs">
                {it.kind === "ride" && (
                  <p className="text-slate-700">
                    <span className="font-semibold" style={{ color }}>🚌 {it.leg.trip.shuttle.name}</span>
                    {it.leg.trip.shuttle.jcbFree && <span className="ml-1 inline-flex items-center gap-0.5 rounded-full border border-red-600 bg-white px-1.5 py-0.5 align-middle text-[10px] font-semibold leading-none text-red-700"><span aria-hidden className="inline-block -translate-y-[1px] leading-none">💳</span>{labels.jcbFree}</span>}
                    <span className="text-slate-500"> · {labels.rideLine.split(" · ").slice(1).join(" · ").replace("{n}", String(it.leg.stops)).replace("{min}", String(Math.round(it.leg.arr - it.leg.dep)))}</span>
                    {it.continues && <span className="ml-1 text-slate-400">({labels.sameStop})</span>}
                  </p>
                )}
                {it.kind === "walk" && <p className="inline-block rounded-lg bg-cyan-50 px-2.5 py-1.5 text-sm font-medium text-cyan-900 ring-1 ring-cyan-200">🚶 {walkText(it.leg, nameOf, labels)}</p>}
                {it.kind === "switch" && <p className="text-slate-500">↕ {labels.samePlace}</p>}
                {it.kind === "gap" && <p className="font-semibold text-red-700">⚠ {labels.gap} ({labels.placeN.replace("{n}", String(it.placeIdx + 1))})</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
