import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { getPublicClient } from "@/lib/supabase/public-client";
import { resolveText, type LocaleRow, type TranslationRow } from "@/domain/i18n/resolve-translation";
import { sourceHash } from "@/domain/i18n/translatable";
import { addDays, toGuamLocal, type ServiceDate } from "@/domain/time/guam-time";
import { eligibilityStatus, type EligibilityStatus } from "@/domain/eligibility";
import { isCalendarActive } from "@/domain/timetable/service-calendar";
import { displayModeFor, type VerificationStatus } from "@/domain/verification/visibility";
import type { Locale } from "@/i18n/config";

/**
 * 사용자 화면 데이터 (anon 키 + RLS: PROD·공개 조건 통과분만 조회된다)
 * 모든 함수는 "public-data" 태그로 캐시되고, 관리자 저장 시 updateTag로 즉시 무효화된다.
 */

export type Translate = (entityId: string, field: string, original: string | null, properNoun?: boolean) => { value: string; unreviewed: boolean } | null;

type TranslationQueryRow = { entity_id: string; field_name: string; locale_code: string; value: string; status: TranslationRow["status"]; source_hash: string | null };

/** 엔터티 id 목록의 번역을 한 번에 읽어 번역 함수로 돌려준다 (설계 5.2 대체 체인 + 원문 변경 감지) */
export async function makeTranslator(db: SupabaseClient, locale: Locale, entityIds: string[]): Promise<Translate> {
  const ids = [...new Set(entityIds)];
  const [locales, translations] = await Promise.all([
    db.from("locale").select("code, fallback_code"),
    ids.length && locale !== "ko"
      ? db.from("translation").select("entity_id, field_name, locale_code, value, status, source_hash").in("entity_id", ids)
      : Promise.resolve({ data: [] as TranslationQueryRow[], error: null }),
  ]);
  if (locales.error) throw locales.error;
  if (translations.error) throw translations.error;
  const localeRows: LocaleRow[] = (locales.data ?? []).map((l) => ({ code: l.code, fallbackCode: l.fallback_code }));
  const byKey = new Map<string, TranslationQueryRow[]>();
  for (const r of (translations.data ?? []) as TranslationQueryRow[]) {
    const key = `${r.entity_id}:${r.field_name}`;
    byKey.set(key, [...(byKey.get(key) ?? []), r]);
  }
  return (entityId, field, original, properNoun = false) => {
    if (original == null || original.trim() === "") return null;
    const hash = sourceHash(original);
    const r = resolveText({
      original,
      originalLocale: "ko",
      requested: locale,
      locales: localeRows,
      isProperNoun: properNoun,
      translations: (byKey.get(`${entityId}:${field}`) ?? []).map((t) => ({
        localeCode: t.locale_code,
        value: t.value,
        status: t.status,
        stale: t.source_hash !== hash,
      })),
    });
    return { value: r.value, unreviewed: r.unreviewed };
  };
}

function guamToday(): ServiceDate {
  return toGuamLocal(new Date()).date;
}

// ---------------------------------------------------------------- 셔틀 상세

export interface PublicStopRef {
  sequence: number;
  stopCode: string;
  stopName: string;
  boarding: boolean;
  alighting: boolean;
  unverified: boolean;
  /** 정류장 대표 좌표 (없으면 null) */
  lat: number | null;
  lng: number | null;
}

export interface PublicTripGroup {
  /** 운행 요일 (0=일 … 6=토) */
  weekdays: number[];
  startDate: string;
  endDate: string;
  /** 오늘부터 60일 안의 예외일 */
  exceptions: { date: string; runs: boolean; reason: string | null }[];
  runsToday: boolean;
  /** trips[i][j] = i번째 운행편의 j번째 정차 시각(경과 분). 서지 않으면 null */
  trips: (number | null)[][];
}

export interface PublicTimetable {
  versionName: string;
  validFrom: string;
  validTo: string | null;
  dataLevel: "A" | "B" | "C" | "D";
  upcoming: boolean;
  verifiedAt: string | null;
  groups: PublicTripGroup[];
}

export interface PublicDirection {
  id: string;
  name: string;
  headsign: string | null;
  stops: PublicStopRef[];
  timetable: PublicTimetable | null;
}

export interface PublicShuttleDetail {
  code: string;
  name: string;
  colorHex: string | null;
  unverified: boolean;
  verifiedAt: string | null;
  notices: { id: string; title: string; content: string; severity: "INFO" | "WARNING" | "CRITICAL" }[];
  /** 정보 출처 (공식 웹페이지 등)와 확인일 */
  sources: { name: string; url: string | null; checkedAt: string | null }[];
  /** 탑승 조건·혜택 (예: JCB 카드 무료 승차) */
  eligibility: { type: string; isPromotion: boolean; from: string; to: string | null; status: EligibilityStatus }[];
  routes: { id: string; name: string; description: string | null; pattern: "ROUND_TRIP" | "LOOP" | "ONE_WAY"; directions: PublicDirection[] }[];
}

const WEEKDAY_COLUMNS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

export async function getShuttleDetail(code: string, locale: Locale): Promise<PublicShuttleDetail | null> {
  "use cache";
  cacheTag("public-data");
  cacheLife("minutes");
  const db = getPublicClient();
  if (!db) return null;

  const { data: shuttle } = await db.from("shuttle").select("id, code, name, color_hex, verification_status, verified_at").eq("code", code).maybeSingle();
  if (!shuttle) return null;

  const [{ data: routes }, { data: notices }, { data: versions }, { data: refs }, { data: elig }] = await Promise.all([
    db.from("route").select("id, name, description, route_pattern, route_direction(id, name, headsign)").eq("shuttle_id", shuttle.id).order("code"),
    db.from("notice").select("id, title, content, severity").eq("shuttle_id", shuttle.id).order("publish_at", { ascending: false }),
    db.from("timetable_version").select("id, name, valid_from, valid_to, data_level, verified_at").eq("shuttle_id", shuttle.id).order("valid_from"),
    db.from("source_reference").select("source_id").eq("entity_type", "shuttle").eq("entity_id", shuttle.id),
    db.from("shuttle_eligibility").select("condition_type, is_promotion, effective_from, effective_to").eq("shuttle_id", shuttle.id).order("effective_from"),
  ]);
  const sourceIds = [...new Set((refs ?? []).map((r) => r.source_id))];
  const { data: sources } = sourceIds.length
    ? await db.from("source").select("id, name, url, checked_at").in("id", sourceIds)
    : { data: [] };
  const directionIds = (routes ?? []).flatMap((r) => (r.route_direction ?? []).map((d: { id: string }) => d.id));

  // 오늘 유효한 버전, 없으면 가장 가까운 예정 버전
  const today = guamToday();
  const current = (versions ?? []).filter((v) => v.valid_from <= today && (!v.valid_to || v.valid_to >= today)).at(-1);
  const version = current ?? (versions ?? []).find((v) => v.valid_from > today) ?? null;

  const [{ data: routeStops }, { data: trips }] = await Promise.all([
    directionIds.length
      ? db.from("route_stop").select("id, direction_id, sequence, boarding_allowed, alighting_allowed, verification_status, stop(id, code, name, verification_status)").in("direction_id", directionIds).order("sequence")
      : Promise.resolve({ data: [] }),
    version
      ? db.from("trip").select("id, direction_id, calendar_id, first_departure_min, service_calendar(*), stop_time(route_stop_id, arrival_min, departure_min)").eq("timetable_version_id", version.id).order("first_departure_min")
      : Promise.resolve({ data: [] }),
  ]);
  const calendarIds = [...new Set((trips ?? []).map((t) => t.calendar_id))];
  const { data: exceptions } = calendarIds.length
    ? await db.from("calendar_exception").select("calendar_id, service_date, exception_type, reason").in("calendar_id", calendarIds).gte("service_date", today).lte("service_date", addDays(today, 60))
    : { data: [] };

  const stopIds = (routeStops ?? []).map((r) => (r.stop as unknown as { id: string } | null)?.id).filter(Boolean) as string[];
  const { data: stopLocs } = stopIds.length
    ? await db.from("stop_public_v").select("id, lat, lng").in("id", stopIds)
    : { data: [] };
  const locOf = new Map((stopLocs ?? []).map((l: { id: string; lat: number; lng: number }) => [l.id, l]));
  const t = await makeTranslator(db, locale, [
    shuttle.id,
    ...(routes ?? []).map((r) => r.id),
    ...directionIds,
    ...stopIds,
    ...(notices ?? []).map((n) => n.id),
    ...(sources ?? []).map((s) => s.id),
  ]);

  const directionOut = (d: { id: string; name: string; headsign: string | null }): PublicDirection => {
    const stops = (routeStops ?? []).filter((r) => r.direction_id === d.id && r.stop);
    const dirTrips = (trips ?? []).filter((tr) => tr.direction_id === d.id && tr.service_calendar);
    const groups = new Map<string, PublicTripGroup>();
    for (const tr of dirTrips) {
      const cal = tr.service_calendar as unknown as Record<string, unknown> & { id: string; start_date: string; end_date: string; verification_status: VerificationStatus };
      if (displayModeFor("timetable", cal.verification_status) === "HIDDEN") continue;
      let g = groups.get(cal.id);
      if (!g) {
        const exc = (exceptions ?? []).filter((e) => e.calendar_id === cal.id);
        const weekdays = WEEKDAY_COLUMNS.flatMap((c, i) => (cal[c] ? [i] : []));
        g = {
          weekdays,
          startDate: cal.start_date,
          endDate: cal.end_date,
          exceptions: exc.map((e) => ({ date: e.service_date, runs: e.exception_type === 1, reason: e.reason })),
          runsToday: isCalendarActive(
            { ...(Object.fromEntries(WEEKDAY_COLUMNS.map((c) => [c, Boolean(cal[c])])) as Record<(typeof WEEKDAY_COLUMNS)[number], boolean>), startDate: cal.start_date, endDate: cal.end_date },
            exc.map((e) => ({ serviceDate: e.service_date, exceptionType: e.exception_type as 1 | 2 })),
            today,
          ),
          trips: [],
        };
        groups.set(cal.id, g);
      }
      g.trips.push(stops.map((s) => {
        const st = (tr.stop_time ?? []).find((x: { route_stop_id: string }) => x.route_stop_id === s.id);
        return st ? (st.departure_min ?? st.arrival_min) : null;
      }));
    }
    return {
      id: d.id,
      name: t(d.id, "name", d.name)!.value,
      headsign: t(d.id, "headsign", d.headsign, true)?.value ?? null,
      stops: stops.map((s) => {
        const stop = s.stop as unknown as { id: string; code: string; name: string; verification_status: VerificationStatus };
        return {
          sequence: s.sequence,
          stopCode: stop.code,
          stopName: t(stop.id, "name", stop.name, true)!.value,
          boarding: s.boarding_allowed,
          alighting: s.alighting_allowed,
          unverified: displayModeFor("stop", stop.verification_status) === "UNVERIFIED_BADGE",
          lat: locOf.get(stop.id)?.lat ?? null,
          lng: locOf.get(stop.id)?.lng ?? null,
        };
      }),
      timetable: version && groups.size
        ? {
            versionName: version.name,
            validFrom: version.valid_from,
            validTo: version.valid_to,
            dataLevel: version.data_level,
            upcoming: !current,
            verifiedAt: version.verified_at,
            // 월요일 시작 순서 (일요일은 뒤로)
            groups: [...groups.values()].sort((a, b) => Math.min(...a.weekdays.map((w) => (w + 6) % 7)) - Math.min(...b.weekdays.map((w) => (w + 6) % 7))),
          }
        : null,
    };
  };

  return {
    code: shuttle.code,
    name: t(shuttle.id, "name", shuttle.name, true)!.value,
    colorHex: shuttle.color_hex,
    unverified: displayModeFor("stop", shuttle.verification_status) === "UNVERIFIED_BADGE",
    verifiedAt: shuttle.verified_at,
    sources: (sources ?? []).map((s) => ({ name: t(s.id, "name", s.name)!.value, url: s.url, checkedAt: s.checked_at })),
    eligibility: (elig ?? []).map((e) => ({ type: e.condition_type, isPromotion: e.is_promotion, from: e.effective_from, to: e.effective_to, status: eligibilityStatus(e.effective_from, e.effective_to, today) })),
    notices: (notices ?? []).map((n) => ({ id: n.id, title: t(n.id, "title", n.title)!.value, content: t(n.id, "content", n.content)!.value, severity: n.severity })),
    routes: (routes ?? []).map((r) => ({
      id: r.id,
      name: t(r.id, "name", r.name, true)!.value,
      description: t(r.id, "description", r.description)?.value ?? null,
      pattern: r.route_pattern,
      directions: (r.route_direction ?? []).map(directionOut),
    })),
  };
}

// ---------------------------------------------------------------- 정류장 상세

export interface PublicPhoto {
  url: string;
  type: "BOARDING" | "ALIGHTING" | "LANDMARK";
  description: string | null;
  direction: string | null;
  takenAt: string | null;
  width: number | null;
  height: number | null;
  unverified: boolean;
}

export interface PublicPoint {
  id: string;
  type: "BOARDING" | "ALIGHTING" | "BOTH";
  description: string | null;
  landmark: string | null;
  lat: number;
  lng: number;
  accuracyM: number | null;
  unverified: boolean;
  photos: PublicPhoto[];
}

export interface PublicStopDetail {
  code: string;
  name: string;
  locationDescription: string | null;
  lat: number;
  lng: number;
  unverified: boolean;
  verifiedAt: string | null;
  points: PublicPoint[];
  /** 이 정류장을 지나는 노선 방향과 오늘 기준 시간표의 이 정류장 시각 */
  services: { shuttleCode: string; shuttleName: string; colorHex: string | null; routeName: string; directionName: string; boarding: boolean; alighting: boolean; times: number[] | null }[];
}

/** 서명 URL 유효 시간. 캐시 수명(분 단위)보다 충분히 길게 둔다. */
const PHOTO_URL_TTL_SECONDS = 60 * 60 * 24;

export async function getStopDetail(code: string, locale: Locale): Promise<PublicStopDetail | null> {
  "use cache";
  cacheTag("public-data");
  cacheLife("minutes");
  const db = getPublicClient();
  if (!db) return null;

  const { data: stop } = await db.from("stop_public_v").select("*").eq("code", code).maybeSingle();
  if (!stop) return null;

  const [{ data: points }, { data: routeStops }] = await Promise.all([
    db.from("stop_point_public_v").select("*").eq("stop_id", stop.id).order("point_type"),
    db.from("route_stop")
      .select("id, boarding_allowed, alighting_allowed, route_direction!inner(id, name, route!inner(id, name, shuttle!inner(id, code, name, color_hex)))")
      .eq("stop_id", stop.id),
  ]);
  const pointIds = (points ?? []).map((p) => p.id);
  const { data: photos } = pointIds.length
    ? await db.from("photo").select("id, stop_point_id, photo_type, storage_key, description, direction_description, taken_at, width, height, is_primary, verification_status").in("stop_point_id", pointIds).eq("is_active", true).order("is_primary", { ascending: false })
    : { data: [] };
  const { data: signed } = photos?.length
    ? await db.storage.from("photos").createSignedUrls(photos.map((p) => p.storage_key), PHOTO_URL_TTL_SECONDS)
    : { data: [] };
  const urlByKey = new Map((signed ?? []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]));

  // 이 정류장의 시각: 오늘 유효한 게시 버전의 운행편 중 이 정차의 시각
  const today = guamToday();
  const routeStopIds = (routeStops ?? []).map((r) => r.id);
  const { data: stopTimes } = routeStopIds.length
    ? await db.from("stop_time")
        .select("route_stop_id, departure_min, arrival_min, trip!inner(id, calendar_id, timetable_version!inner(valid_from, valid_to), service_calendar(*))")
        .in("route_stop_id", routeStopIds)
    : { data: [] };
  const calIds = [...new Set((stopTimes ?? []).map((s) => (s.trip as unknown as { calendar_id: string }).calendar_id))];
  const { data: exceptions } = calIds.length
    ? await db.from("calendar_exception").select("calendar_id, service_date, exception_type").in("calendar_id", calIds).eq("service_date", today)
    : { data: [] };

  const directionIds = (routeStops ?? []).map((r) => (r.route_direction as unknown as { id: string }).id);
  const routeIds = (routeStops ?? []).map((r) => (r.route_direction as unknown as { route: { id: string } }).route.id);
  const shuttleIds = (routeStops ?? []).map((r) => (r.route_direction as unknown as { route: { shuttle: { id: string } } }).route.shuttle.id);
  const t = await makeTranslator(db, locale, [stop.id, ...pointIds, ...(photos ?? []).map((p) => p.id), ...directionIds, ...routeIds, ...shuttleIds]);

  return {
    code: stop.code,
    name: t(stop.id, "name", stop.name, true)!.value,
    locationDescription: t(stop.id, "location_description", stop.location_description)?.value ?? null,
    lat: stop.lat,
    lng: stop.lng,
    unverified: displayModeFor("stop", stop.verification_status) === "UNVERIFIED_BADGE",
    verifiedAt: stop.verified_at,
    points: (points ?? []).map((p) => ({
      id: p.id,
      type: p.point_type,
      description: t(p.id, "description", p.description)?.value ?? null,
      landmark: t(p.id, "landmark_description", p.landmark_description)?.value ?? null,
      lat: p.lat,
      lng: p.lng,
      accuracyM: p.location_accuracy_m,
      unverified: displayModeFor("stop", p.verification_status) === "UNVERIFIED_BADGE",
      photos: (photos ?? [])
        .filter((ph) => ph.stop_point_id === p.id && urlByKey.has(ph.storage_key))
        .map((ph) => ({
          url: urlByKey.get(ph.storage_key)!,
          type: ph.photo_type,
          description: t(ph.id, "description", ph.description)?.value ?? null,
          direction: t(ph.id, "direction_description", ph.direction_description)?.value ?? null,
          takenAt: ph.taken_at,
          width: ph.width,
          height: ph.height,
          unverified: displayModeFor("photo", ph.verification_status) === "UNVERIFIED_BADGE",
        })),
    })),
    services: (routeStops ?? []).map((rs) => {
      const dir = rs.route_direction as unknown as { id: string; name: string; route: { id: string; name: string; shuttle: { id: string; code: string; name: string; color_hex: string | null } } };
      const times = (stopTimes ?? [])
        .filter((st) => {
          if (st.route_stop_id !== rs.id) return false;
          const trip = st.trip as unknown as { calendar_id: string; timetable_version: { valid_from: string; valid_to: string | null }; service_calendar: (Record<string, unknown> & { start_date: string; end_date: string; verification_status: VerificationStatus }) | null };
          const v = trip.timetable_version;
          const cal = trip.service_calendar;
          if (!cal || displayModeFor("timetable", cal.verification_status) === "HIDDEN") return false;
          if (v.valid_from > today || (v.valid_to && v.valid_to < today)) return false;
          return isCalendarActive(
            { ...(Object.fromEntries(WEEKDAY_COLUMNS.map((c) => [c, Boolean(cal[c])])) as Record<(typeof WEEKDAY_COLUMNS)[number], boolean>), startDate: cal.start_date, endDate: cal.end_date },
            (exceptions ?? []).filter((e) => e.calendar_id === trip.calendar_id).map((e) => ({ serviceDate: e.service_date, exceptionType: e.exception_type as 1 | 2 })),
            today,
          );
        })
        .map((st) => (st.departure_min ?? st.arrival_min) as number)
        .filter((m) => m != null)
        .sort((a, b) => a - b);
      return {
        shuttleCode: dir.route.shuttle.code,
        shuttleName: t(dir.route.shuttle.id, "name", dir.route.shuttle.name, true)!.value,
        colorHex: dir.route.shuttle.color_hex,
        routeName: t(dir.route.id, "name", dir.route.name, true)!.value,
        directionName: t(dir.id, "name", dir.name)!.value,
        boarding: rs.boarding_allowed,
        alighting: rs.alighting_allowed,
        times: times.length ? times : null,
      };
    }),
  };
}
