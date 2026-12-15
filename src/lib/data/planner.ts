import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getPublicClient } from "@/lib/supabase/public-client";
import { makeTranslator } from "./public";
import { assertServiceDate, type ServiceDate } from "@/domain/time/guam-time";
import { eligibilityStatus, JCB_CARD } from "@/domain/eligibility";
import { isCalendarActive } from "@/domain/timetable/service-calendar";
import { displayModeFor, type VerificationStatus } from "@/domain/verification/visibility";
import type { PlannerStop, PlannerTrip } from "@/domain/planner/plan";
import type { Locale } from "@/i18n/config";

export interface PlannerData {
  date: ServiceDate;
  /** 공개 시간표가 있는 셔틀이 서는 정류장만 (id = 정류장 코드) */
  stops: PlannerStop[];
  trips: PlannerTrip[];
}

const WEEKDAY_COLUMNS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

/** 해당 날짜에 운행하는 모든 셔틀의 운행편 (일정 짜기용) */
export async function getPlannerData(date: string, locale: Locale): Promise<PlannerData | null> {
  "use cache";
  cacheTag("public-data");
  cacheLife("minutes");
  assertServiceDate(date);
  const db = getPublicClient();
  if (!db) return null;

  const [{ data: shuttles }, { data: versions }] = await Promise.all([
    db.from("shuttle").select("id, code, name, color_hex, is_active"),
    db.from("timetable_version").select("id, shuttle_id, valid_from, valid_to").lte("valid_from", date).order("valid_from"),
  ]);
  // 셔틀마다 그날 유효한 최신 버전 하나
  const versionOf = new Map<string, string>();
  for (const v of versions ?? []) if (!v.valid_to || v.valid_to >= date) versionOf.set(v.shuttle_id, v.id);
  const shuttleOf = new Map((shuttles ?? []).filter((s) => s.is_active).map((s) => [s.id, s]));
  const versionIds = [...versionOf.entries()].filter(([sid]) => shuttleOf.has(sid)).map(([, vid]) => vid);
  if (!versionIds.length) return { date, stops: [], trips: [] };

  const { data: elig } = await db.from("shuttle_eligibility").select("shuttle_id, condition_type, effective_from, effective_to").in("shuttle_id", [...shuttleOf.keys()]);
  const jcbShuttles = new Set((elig ?? []).filter((e) => e.condition_type === JCB_CARD && eligibilityStatus(e.effective_from, e.effective_to, date) === "active").map((e) => e.shuttle_id));

  const { data: trips } = await db
    .from("trip")
    .select("id, timetable_version_id, calendar_id, service_calendar(*), stop_time(arrival_min, departure_min, route_stop(sequence, stop(id, code, name)))")
    .in("timetable_version_id", versionIds);
  const calendarIds = [...new Set((trips ?? []).map((t) => t.calendar_id))];
  const { data: exceptions } = calendarIds.length
    ? await db.from("calendar_exception").select("calendar_id, service_date, exception_type").in("calendar_id", calendarIds).eq("service_date", date)
    : { data: [] };

  const shuttleByVersion = new Map([...versionOf.entries()].map(([sid, vid]) => [vid, shuttleOf.get(sid)!]));
  type Stop = { id: string; code: string; name: string };
  const stopById = new Map<string, Stop>();
  const out: (Omit<PlannerTrip, "shuttle"> & { shuttleId: string })[] = [];
  for (const tr of trips ?? []) {
    const cal = tr.service_calendar as unknown as Record<string, unknown> & { id: string; start_date: string; end_date: string; verification_status: VerificationStatus } | null;
    if (!cal || displayModeFor("timetable", cal.verification_status) === "HIDDEN") continue;
    const runs = isCalendarActive(
      { ...(Object.fromEntries(WEEKDAY_COLUMNS.map((c) => [c, Boolean(cal[c])])) as Record<(typeof WEEKDAY_COLUMNS)[number], boolean>), startDate: cal.start_date, endDate: cal.end_date },
      (exceptions ?? []).filter((e) => e.calendar_id === cal.id).map((e) => ({ serviceDate: e.service_date, exceptionType: e.exception_type as 1 | 2 })),
      date,
    );
    if (!runs) continue;
    const sh = shuttleByVersion.get(tr.timetable_version_id);
    if (!sh) continue;
    const calls = ((tr.stop_time ?? []) as unknown as { arrival_min: number | null; departure_min: number | null; route_stop: { sequence: number; stop: Stop } }[])
      .filter((s) => s.route_stop?.stop)
      .sort((a, b) => a.route_stop.sequence - b.route_stop.sequence)
      .map((s) => {
        stopById.set(s.route_stop.stop.id, s.route_stop.stop);
        return { stopId: s.route_stop.stop.code, min: (s.departure_min ?? s.arrival_min)! };
      });
    if (calls.length > 1) out.push({ id: tr.id, shuttleId: sh.id, calls });
  }

  const ids = [...stopById.keys()];
  const [{ data: locs }, t] = await Promise.all([
    ids.length ? db.from("stop_public_v").select("id, lat, lng").in("id", ids) : Promise.resolve({ data: [] }),
    makeTranslator(db, locale, [...ids, ...shuttleOf.keys()]),
  ]);
  const locOf = new Map((locs ?? []).map((l: { id: string; lat: number | null; lng: number | null }) => [l.id, l]));

  return {
    date,
    stops: [...stopById.values()]
      .map((s) => ({ id: s.code, name: t(s.id, "name", s.name, true)!.value, lat: locOf.get(s.id)?.lat ?? null, lng: locOf.get(s.id)?.lng ?? null }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    trips: out.map(({ shuttleId, ...tr }) => {
      const sh = shuttleOf.get(shuttleId)!;
      return { ...tr, shuttle: { code: sh.code, name: t(sh.id, "name", sh.name, true)!.value, color: sh.color_hex, jcbFree: jcbShuttles.has(sh.id) } };
    }),
  };
}
