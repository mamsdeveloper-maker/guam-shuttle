"use client";

import { useEffect, useRef, useState } from "react";
import { toGuamLocal } from "@/domain/time/guam-time";
import { locateBuses } from "@/domain/timetable/bus-position";
import { ServiceTime } from "./service-time";

export interface TimetableTab {
  label: string;
  runsToday: boolean | null;
  exceptions: string | null;
  trips: (number | null)[][];
}

const LAST_BUS_COLOR = "#7b2d9e";

/**
 * 운행 요일별 시간표.
 * 정류장(행, 노선을 따라 세로 타임라인) × 운행편(열). 공식 인쇄물 디자인을 옮기지 않고 앱 고유 스타일로 그린다.
 * - 탭 안에서 한 번도 서지 않는 정류장 행은 숨긴다.
 * - 오늘 운행하는 탭이면 다음 출발 편 열을 강조한다.
 */
export function TimetableTabs({ tabs, stops, labels, color, lastBusPurple = false }: {
  tabs: TimetableTab[];
  /** 노선 정차 순서대로: 표시 번호(현장 정류장 번호 등)와 이름 */
  stops: { badge: string; name: string }[];
  color: string;
  /** 막차를 보라색으로 구분 (운영사 자료에서 막차 경로가 다른 노선) */
  lastBusPurple?: boolean;
  labels: { stop: string; trip: string; runsToday: string; notToday: string; exceptions: string; nextDay: string; next: string; lastBus: string; noStop: string; busHere: string };
}) {
  const [active, setActive] = useState(() => Math.max(0, tabs.findIndex((t) => t.runsToday)));
  const [nowMin, setNowMin] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNowMin(toGuamLocal(new Date()).minutes);
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  const tab = tabs[active];
  const scroller = useRef<HTMLDivElement>(null);
  const scrolledFor = useRef<number | null>(null);
  // 현재 시각 기준 다음 편(없으면 마지막 편) 열이 이름 칸 바로 옆에 오도록 가로 스크롤 (탭마다 한 번)
  useEffect(() => {
    const box = scroller.current;
    if (!box || nowMin === null || !tab || scrolledFor.current === active) return;
    scrolledFor.current = active;
    const f = (t: (number | null)[]) => t.find((m) => m !== null) ?? Infinity;
    let idx = tab.trips.findIndex((t) => f(t) >= nowMin);
    if (idx < 0) idx = tab.trips.length - 1;
    // 직전 편이 아직 운행 중일 수 있으니 한 편 앞부터 보여 준다
    const target = box.querySelectorAll<HTMLElement>("thead th")[Math.max(0, idx - 1) + 1];
    const sticky = box.querySelector<HTMLElement>("thead th")?.offsetWidth ?? 0;
    if (target) box.scrollLeft = Math.max(0, target.offsetLeft - sticky);
  }, [active, nowMin, tab]);
  if (!tab) return null;
  const rows = stops.map((s, i) => ({ ...s, i })).filter(({ i }) => tab.trips.some((t) => t[i] !== null));
  const first = (t: (number | null)[]) => t.find((m) => m !== null) ?? Infinity;
  const nextTrip = tab.runsToday && nowMin !== null ? tab.trips.findIndex((t) => first(t) >= nowMin) : -1;
  const lastIdx = tab.trips.length - 1;
  // 지금 운행 중인 버스: 정차 중이면 그 정류장 행(at), 이동 중이면 출발한 정류장 행의 아래 구간(after)에 🚌 표시
  const busAt = new Map<number, "at" | "after">();
  const busCols = new Set<number>();
  // 지나온 구간 표시용: 행 축 위의 버스 진행 위치(실수, 0 = 첫 행). 운행 중인 버스가 없으면 null
  let progress: number | null = null;
  if (tab.runsToday && nowMin !== null) {
    for (const b of locateBuses(tab.trips, nowMin)) {
      busCols.add(b.trip);
      let r = -1;
      rows.forEach((row, ri) => { if (row.i <= b.from) r = ri; });
      if (r >= 0) {
        busAt.set(r, b.atStop !== null && rows[r].i === b.atStop ? "at" : "after");
        const nextRow = rows[r + 1];
        const frac = nextRow && b.atStop === null ? Math.min(1, Math.max(0, (b.x - rows[r].i) / (nextRow.i - rows[r].i))) : 0;
        progress = Math.max(progress ?? 0, r + frac);
      }
    }
  }
  const lastColor = lastBusPurple ? LAST_BUS_COLOR : color;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {tabs.length > 1 && (
          <div role="tablist" className="inline-flex rounded-full bg-slate-100 p-1">
            {tabs.map((t, i) => (
              <button
                key={i}
                role="tab"
                type="button"
                aria-selected={i === active}
                onClick={() => setActive(i)}
                className={`min-h-9 rounded-full px-4 text-sm font-semibold transition ${i === active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                {t.label}
                {t.runsToday && <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: color }} aria-label={labels.runsToday} />}
              </button>
            ))}
          </div>
        )}
        {tab.runsToday !== null && (
          <span className={`text-xs ${tab.runsToday ? "font-medium text-slate-700" : "text-slate-500"}`}>
            {tab.runsToday ? `● ${labels.runsToday}` : labels.notToday}
          </span>
        )}
      </div>
      {tab.exceptions && <p className="text-xs text-amber-800">{labels.exceptions}: {tab.exceptions}</p>}

      <div ref={scroller} role="tabpanel" className="overflow-x-auto rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
        <table className="min-w-full border-separate border-spacing-0 text-sm tabular-nums">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-[1] border-b border-slate-200 bg-white px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                {labels.stop}
              </th>
              {tab.trips.map((_, ti) => {
                const isNext = ti === nextTrip;
                const isLast = ti === lastIdx && tab.trips.length > 1;
                return (
                  <th key={ti} scope="col" className="border-b border-slate-200 px-1.5 py-2 text-center text-xs font-medium text-slate-500 sm:px-2"
                    style={isNext ? { background: `${color}1a` } : undefined}>
                    <span className="block">{labels.trip.replace("{n}", String(ti + 1))}</span>
                    {isNext ? (
                      <span className="mt-0.5 inline-block rounded-full px-1.5 text-[10px] font-bold text-slate-800" style={{ background: `${color}33`, boxShadow: `inset 0 0 0 1px ${color}88` }}>{labels.next}</span>
                    ) : isLast ? (
                      <span className="mt-0.5 inline-block rounded-full border px-1.5 text-[10px] font-bold" style={{ color: lastColor, borderColor: lastColor }}>{labels.lastBus}</span>
                    ) : null}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ badge, name, i }, ri) => (
              <tr key={i} className="group">
                {/* 좁은 화면: 이름 칸을 8.5rem 으로 제한하고 줄바꿈 → 운행편이 더 많이 보인다 */}
                <th scope="row" className="sticky left-0 z-[1] max-w-[8.5rem] bg-white py-0 pl-2 pr-2 text-left text-xs font-medium text-slate-800 group-hover:bg-slate-50 sm:max-w-none sm:whitespace-nowrap sm:pl-3 sm:pr-3 sm:text-sm">
                  <span className="flex items-stretch gap-1.5 sm:gap-2">
                    {/* 노선 타임라인: 세로선 + 정류장 점 (이름이 두 줄이면 함께 늘어남) */}
                    <span aria-hidden className="relative flex min-h-9 w-3 shrink-0 items-center justify-center">
                      {/* 세로선 위·아래 절반. 버스가 지나온 부분은 진하게, 남은 부분은 연하게 */}
                      {[0, 1].map((half) => {
                        if ((half === 0 && ri === 0) || (half === 1 && ri === rows.length - 1)) return null;
                        // half 0: 이전 행에서 이 행으로 오는 구간의 뒤쪽 절반, half 1: 이 행에서 다음 행으로 가는 구간의 앞쪽 절반
                        const seg = half === 0 ? ri - 1 : ri;
                        const f = progress === null ? 1 : Math.min(1, Math.max(0, progress - seg));
                        const done = half === 0 ? Math.min(1, Math.max(0, (f - 0.5) / 0.5)) : Math.min(1, Math.max(0, f / 0.5));
                        return (
                          <span key={half} className="absolute w-0.5 overflow-hidden" style={{ background: `${color}40`, top: half === 0 ? 0 : "50%", bottom: half === 0 ? "50%" : 0 }}>
                            <span className="block w-full" style={{ background: color, height: `${done * 100}%` }} />
                          </span>
                        );
                      })}
                      <span className="relative h-2.5 w-2.5 rounded-full border-2 bg-white" style={{ borderColor: color }} />
                      {busAt.get(ri) && (
                        <span
                          className="absolute left-1/2 z-[2] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white text-[15px] leading-none shadow ring-2"
                          style={{ top: busAt.get(ri) === "at" ? "50%" : "calc(100% - 9px)", ["--tw-ring-color" as string]: color }}
                          role="img"
                          aria-label={labels.busHere}
                        >
                          🚌
                        </span>
                      )}
                    </span>
                    <span className="flex items-center py-1">
                      <span className="mr-1 w-5 shrink-0 text-right text-[11px] font-semibold text-slate-400 sm:mr-2 sm:w-6">{badge}</span>
                      <span className="leading-tight">{name}</span>
                    </span>
                  </span>
                </th>
                {tab.trips.map((t, ti) => {
                  const m = t[i];
                  const isNext = ti === nextTrip;
                  const isLast = ti === lastIdx && tab.trips.length > 1;
                  const ends = m !== null && t.slice(i + 1).every((x) => x === null);
                  return (
                    <td key={ti} className="px-1.5 text-center group-hover:bg-slate-50 sm:px-2"
                      style={isNext ? { background: `${color}12` } : undefined}>
                      {m === null ? (
                        <span className="text-slate-300" aria-label={labels.noStop}>·</span>
                      ) : (
                        <span className={ends || ri === 0 ? "font-semibold" : "text-slate-700"} style={isLast ? { color: lastColor } : undefined}>
                          <ServiceTime minutes={m} nextDayLabel={labels.nextDay} />
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
