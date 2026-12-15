"use server";
import { redirect } from "next/navigation";
import { refresh, updateTag } from "next/cache";
import { getSessionClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin/auth";
import {
  optionalText,
  parseCode,
  parseCoordinate,
  parseRequiredText,
  parseVerificationChange,
  toWktPoint,
} from "@/domain/admin/validate";
import { allowedPhotoTypes, isPhotoKeyFor, type PhotoType } from "@/domain/admin/photo";
import { findTranslatable, sourceHash } from "@/domain/i18n/translatable";
import { guamLocalInputToInstant } from "@/domain/time/guam-time";
import { parseTripTimes } from "@/domain/timetable/trip-input";
import { canPublish } from "@/domain/timetable/publish-checks";
import { loadPublishIssues } from "@/lib/admin/timetable";
import { moveItem, removeItem, resolveRouteStopPoints, type PointRef } from "@/domain/admin/route-order";
import type { ActionState } from "./action-state";

/** 공개 화면 캐시 태그 (src/lib/data/home.ts) */
const PUBLIC_TAG = "public-data";

function dataset(value: FormDataEntryValue | null): "PROD" | "TEST" {
  return value === "PROD" ? "PROD" : "TEST";
}

function dbError(error: { message: string; code?: string } | null): ActionState | null {
  if (!error) return null;
  if (error.code === "23505") return { error: "이미 같은 코드가 있습니다." };
  if (error.code === "42501") return { error: "권한이 없습니다. 2단계 인증 상태와 관리자 권한을 확인하세요." };
  return { error: `저장하지 못했습니다: ${error.message}` };
}

// ---------------------------------------------------------------- 인증

export async function signIn(_: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "이메일과 비밀번호를 입력하세요." };
  const db = await getSessionClient();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return { error: "로그인하지 못했습니다. 이메일과 비밀번호를 확인하세요." };
  // [개발 중 MFA 비활성화] 출시 전 아래 줄을 redirect("/admin/mfa")로 되돌릴 것
  // redirect("/admin/mfa");
  redirect("/admin");
}

export async function signOut(): Promise<void> {
  const db = await getSessionClient();
  await db.auth.signOut();
  redirect("/admin/login");
}

// ---------------------------------------------------------------- 운영사·셔틀

export async function createOperator(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const code = parseCode(formData.get("code"));
  if (!code.ok) return { error: code.error };
  const name = parseRequiredText(formData.get("name"), "이름");
  if (!name.ok) return { error: name.error };
  const { error } = await db.from("operator").insert({
    code: code.value,
    name: name.value,
    website_url: optionalText(formData.get("website_url"), 500),
    dataset: dataset(formData.get("dataset")),
  });
  return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: "운영사를 추가했습니다." });
}

export async function createShuttle(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const operatorId = String(formData.get("operator_id") ?? "");
  if (!operatorId) return { error: "운영사를 선택하세요." };
  const code = parseCode(formData.get("code"));
  if (!code.ok) return { error: code.error };
  const name = parseRequiredText(formData.get("name"), "이름");
  if (!name.ok) return { error: name.error };
  const color = optionalText(formData.get("color_hex"), 7);
  if (color && !/^#[0-9A-Fa-f]{6}$/.test(color)) return { error: "색상은 #RRGGBB 형식으로 입력하세요." };
  const { error } = await db.from("shuttle").insert({
    operator_id: operatorId,
    code: code.value,
    name: name.value,
    color_hex: color,
    is_active: formData.get("is_active") === "on",
    dataset: dataset(formData.get("dataset")),
  });
  return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: "셔틀을 추가했습니다." });
}

// ---------------------------------------------------------------- 정류장·지점

export async function createStop(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const code = parseCode(formData.get("code"));
  if (!code.ok) return { error: code.error };
  const name = parseRequiredText(formData.get("name"), "정류장 이름");
  if (!name.ok) return { error: name.error };
  const coord = parseCoordinate(formData.get("lat"), formData.get("lng"));
  if (!coord.ok) return { error: coord.error };
  const { data, error } = await db
    .from("stop")
    .insert({
      code: code.value,
      name: name.value,
      representative_location: toWktPoint(coord.value),
      location_description: optionalText(formData.get("location_description")),
      dataset: dataset(formData.get("dataset")),
    })
    .select("id")
    .single();
  const failed = dbError(error);
  if (failed) return failed;
  updateTag(PUBLIC_TAG);
  redirect(`/admin/stops/${data!.id}`);
}

export async function createStopPoint(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const stopId = String(formData.get("stop_id") ?? "");
  const pointType = String(formData.get("point_type") ?? "");
  if (!["BOARDING", "ALIGHTING", "BOTH"].includes(pointType)) return { error: "지점 유형을 선택하세요." };
  const coord = parseCoordinate(formData.get("lat"), formData.get("lng"));
  if (!coord.ok) return { error: coord.error };
  const accuracyText = String(formData.get("location_accuracy_m") ?? "").trim();
  const accuracy = accuracyText ? Number(accuracyText) : null;
  if (accuracy !== null && (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 999)) {
    return { error: "측정 오차는 0~999m 사이 숫자로 입력하세요." };
  }
  const { data: stop } = await db.from("stop").select("dataset").eq("id", stopId).maybeSingle();
  if (!stop) return { error: "정류장을 찾을 수 없습니다." };
  const { error } = await db.from("stop_point").insert({
    stop_id: stopId,
    point_type: pointType,
    location: toWktPoint(coord.value),
    location_accuracy_m: accuracy,
    description: optionalText(formData.get("description")),
    landmark_description: optionalText(formData.get("landmark_description")),
    dataset: stop.dataset, // 지점은 정류장과 같은 데이터 구분을 따른다
  });
  return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: "지점을 추가했습니다." });
}

// ---------------------------------------------------------------- 노선·방향·정차 순서

const ROUTE_PATTERNS = ["ROUND_TRIP", "LOOP", "ONE_WAY"] as const;

export async function createRoute(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const shuttleId = String(formData.get("shuttle_id") ?? "");
  const code = parseCode(formData.get("code"));
  if (!code.ok) return { error: code.error };
  const name = parseRequiredText(formData.get("name"), "노선 이름");
  if (!name.ok) return { error: name.error };
  const pattern = String(formData.get("route_pattern") ?? "");
  if (!ROUTE_PATTERNS.includes(pattern as (typeof ROUTE_PATTERNS)[number])) return { error: "운행 형태를 선택하세요." };
  const { data: shuttle } = await db.from("shuttle").select("dataset").eq("id", shuttleId).maybeSingle();
  if (!shuttle) return { error: "셔틀을 선택하세요." };
  const { data, error } = await db
    .from("route")
    .insert({
      shuttle_id: shuttleId,
      code: code.value,
      name: name.value,
      route_pattern: pattern,
      description: optionalText(formData.get("description")),
      dataset: shuttle.dataset, // 노선은 셔틀과 같은 데이터 구분을 따른다
    })
    .select("id")
    .single();
  const failed = dbError(error);
  if (failed) return failed;
  updateTag(PUBLIC_TAG);
  redirect(`/admin/routes/${data!.id}`);
}

export async function createDirection(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const routeId = String(formData.get("route_id") ?? "");
  const name = parseRequiredText(formData.get("name"), "방향 이름");
  if (!name.ok) return { error: name.error };
  const gtfsText = String(formData.get("gtfs_direction_id") ?? "");
  const gtfs = gtfsText === "0" || gtfsText === "1" ? Number(gtfsText) : null;
  const { data: route } = await db.from("route").select("dataset").eq("id", routeId).maybeSingle();
  if (!route) return { error: "노선을 찾을 수 없습니다." };
  const { error } = await db.from("route_direction").insert({
    route_id: routeId,
    name: name.value,
    headsign: optionalText(formData.get("headsign"), 200),
    gtfs_direction_id: gtfs,
    dataset: route.dataset,
  });
  return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: "방향을 추가했습니다." });
}

async function loadPoint(db: Awaited<ReturnType<typeof requireAdmin>>["db"], id: string): Promise<PointRef | null> {
  if (!id) return null;
  const { data } = await db.from("stop_point").select("id, stop_id, point_type").eq("id", id).maybeSingle();
  return data ? { id: data.id, stopId: data.stop_id, pointType: data.point_type } : null;
}

async function orderedStopIds(db: Awaited<ReturnType<typeof requireAdmin>>["db"], directionId: string): Promise<string[]> {
  const { data } = await db.from("route_stop").select("id").eq("direction_id", directionId).order("sequence");
  return (data ?? []).map((r) => r.id);
}

export async function addRouteStop(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const directionId = String(formData.get("direction_id") ?? "");
  const { data: direction } = await db.from("route_direction").select("dataset").eq("id", directionId).maybeSingle();
  if (!direction) return { error: "방향을 찾을 수 없습니다." };
  const boardingId = String(formData.get("boarding_point_id") ?? "");
  const alightingId = String(formData.get("alighting_point_id") ?? "");
  const [boarding, alighting] = await Promise.all([loadPoint(db, boardingId), loadPoint(db, alightingId)]);
  if ((boardingId && !boarding) || (alightingId && !alighting)) return { error: "지점을 찾을 수 없습니다." };
  const points = resolveRouteStopPoints(boarding, alighting);
  if (!points.ok) return { error: points.error };

  const current = await orderedStopIds(db, directionId);
  const { error } = await db.from("route_stop").insert({
    direction_id: directionId,
    stop_id: points.value.stopId,
    sequence: current.length + 1,
    boarding_point_id: points.value.boardingPointId,
    alighting_point_id: points.value.alightingPointId,
    boarding_allowed: points.value.boardingPointId !== null,
    alighting_allowed: points.value.alightingPointId !== null,
    dataset: direction.dataset,
  });
  return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: "정차를 추가했습니다." });
}

async function resequence(db: Awaited<ReturnType<typeof requireAdmin>>["db"], directionId: string, ids: string[]) {
  const { error } = await db.rpc("resequence_route_stops", { p_direction_id: directionId, p_ordered_ids: ids });
  return dbError(error);
}

/** 위/아래 이동, 삭제 (form 버튼 name="op" value="up|down|remove") */
export async function changeRouteStop(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const directionId = String(formData.get("direction_id") ?? "");
  const id = String(formData.get("id") ?? "");
  const op = String(formData.get("op") ?? "");
  const current = await orderedStopIds(db, directionId);

  if (op === "remove") {
    const next = removeItem(current, id);
    if (!next) return { error: "정차를 찾을 수 없습니다." };
    const { error } = await db.from("route_stop").delete().eq("id", id);
    const failed = dbError(error) ?? (next.length ? await resequence(db, directionId, next) : null);
    if (failed) return failed;
    updateTag(PUBLIC_TAG);
    return { ok: "정차를 뺐습니다." };
  }
  if (op === "up" || op === "down") {
    const next = moveItem(current, id, op === "up" ? -1 : 1);
    if (!next) return { error: "더 이동할 수 없습니다." };
    const failed = await resequence(db, directionId, next);
    if (failed) return failed;
    updateTag(PUBLIC_TAG);
    return { ok: "순서를 바꿨습니다." };
  }
  return { error: "알 수 없는 작업입니다." };
}

// ---------------------------------------------------------------- 시간표

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;

export async function createTimetableVersion(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const shuttleId = String(formData.get("shuttle_id") ?? "");
  const name = parseRequiredText(formData.get("name"), "버전 이름");
  if (!name.ok) return { error: name.error };
  const validFrom = String(formData.get("valid_from") ?? "");
  const validTo = String(formData.get("valid_to") ?? "") || null;
  if (!DATE_RE.test(validFrom)) return { error: "시작일을 입력하세요." };
  if (validTo && (!DATE_RE.test(validTo) || validTo < validFrom)) return { error: "종료일은 시작일 이후여야 합니다." };
  const level = String(formData.get("data_level") ?? "D");
  if (!["A", "B", "C", "D"].includes(level)) return { error: "자료 수준을 선택하세요." };
  const { data: shuttle } = await db.from("shuttle").select("dataset").eq("id", shuttleId).maybeSingle();
  if (!shuttle) return { error: "셔틀을 선택하세요." };
  const { data, error } = await db
    .from("timetable_version")
    .insert({ shuttle_id: shuttleId, name: name.value, valid_from: validFrom, valid_to: validTo, data_level: level, dataset: shuttle.dataset })
    .select("id")
    .single();
  const failed = dbError(error);
  if (failed) return failed;
  redirect(`/admin/timetables/${data!.id}`);
}

export async function createCalendar(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const code = parseCode(formData.get("code"));
  if (!code.ok) return { error: code.error };
  const start = String(formData.get("start_date") ?? "");
  const end = String(formData.get("end_date") ?? "");
  if (!DATE_RE.test(start) || !DATE_RE.test(end) || end < start) return { error: "운행 기간(시작일·종료일)을 올바르게 입력하세요." };
  const days = Object.fromEntries(WEEKDAYS.map((d) => [d, formData.get(d) === "on"]));
  if (!Object.values(days).some(Boolean)) return { error: "운행 요일을 하나 이상 고르세요." };
  const { error } = await db.from("service_calendar").insert({ code: code.value, start_date: start, end_date: end, ...days, dataset: dataset(formData.get("dataset")) });
  return dbError(error) ?? (refresh(), { ok: "운행 요일을 추가했습니다." });
}

/** 운행 요일 묶음의 기간·요일 수정 (코드와 데이터 구분은 바꾸지 않는다). 변경은 공지 제안으로 자동 기록된다 */
export async function updateCalendar(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const id = String(formData.get("id") ?? "");
  const start = String(formData.get("start_date") ?? "");
  const end = String(formData.get("end_date") ?? "");
  if (!DATE_RE.test(start) || !DATE_RE.test(end) || end < start) return { error: "운행 기간(시작일·종료일)을 올바르게 입력하세요." };
  const days = Object.fromEntries(WEEKDAYS.map((d) => [d, formData.get(d) === "on"]));
  if (!Object.values(days).some(Boolean)) return { error: "운행 요일을 하나 이상 고르세요." };
  const { data: found } = await db.from("service_calendar").select("id").eq("id", id).maybeSingle();
  if (!found) return { error: "운행 요일을 찾을 수 없습니다." };
  const { error } = await db.from("service_calendar").update({ start_date: start, end_date: end, ...days }).eq("id", id);
  return dbError(error) ?? (updateTag(PUBLIC_TAG), refresh(), { ok: "저장했습니다. 기간·요일이 바뀌었다면 공지 화면에 제안이 생깁니다." });
}

export async function addCalendarException(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const calendarId = String(formData.get("calendar_id") ?? "");
  const date = String(formData.get("service_date") ?? "");
  const type = Number(formData.get("exception_type"));
  if (!DATE_RE.test(date)) return { error: "날짜를 입력하세요." };
  if (type !== 1 && type !== 2) return { error: "운행 추가/제외를 고르세요." };
  const { data: cal } = await db.from("service_calendar").select("dataset").eq("id", calendarId).maybeSingle();
  if (!cal) return { error: "운행 요일을 찾을 수 없습니다." };
  const { error } = await db.from("calendar_exception").insert({
    calendar_id: calendarId, service_date: date, exception_type: type, reason: optionalText(formData.get("reason"), 200), dataset: cal.dataset,
  });
  if (error?.code === "23505") return { error: "그 날짜에는 이미 예외가 있습니다." };
  return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: "예외일을 추가했습니다." });
}

export async function createTrip(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const versionId = String(formData.get("timetable_version_id") ?? "");
  const directionId = String(formData.get("direction_id") ?? "");
  const calendarId = String(formData.get("calendar_id") ?? "");
  const [{ data: version }, { data: direction }, { data: calendar }] = await Promise.all([
    db.from("timetable_version").select("shuttle_id, dataset, status").eq("id", versionId).maybeSingle(),
    db.from("route_direction").select("id, route(shuttle_id)").eq("id", directionId).maybeSingle(),
    db.from("service_calendar").select("dataset").eq("id", calendarId).maybeSingle(),
  ]);
  if (!version) return { error: "시간표 버전을 찾을 수 없습니다." };
  if (version.status !== "DRAFT") return { error: "작성 중(DRAFT) 버전에만 운행편을 추가할 수 있습니다." };
  if (!direction || (direction.route as unknown as { shuttle_id: string })?.shuttle_id !== version.shuttle_id) return { error: "이 셔틀의 노선 방향을 고르세요." };
  if (!calendar) return { error: "운행 요일을 고르세요." };
  if (calendar.dataset !== version.dataset) return { error: "운행 요일과 시간표의 데이터 구분(테스트/실데이터)이 다릅니다." };

  const { data: routeStops } = await db.from("route_stop").select("id, sequence").eq("direction_id", directionId);
  const parsed = parseTripTimes((routeStops ?? []).map((r) => ({ routeStopId: r.id, sequence: r.sequence, text: String(formData.get(`t_${r.id}`) ?? "") })));
  if (!parsed.ok) return { error: parsed.error };

  const { data: trip, error } = await db
    .from("trip")
    .insert({ timetable_version_id: versionId, direction_id: directionId, calendar_id: calendarId, first_departure_min: parsed.value.firstDepartureMin, dataset: version.dataset })
    .select("id")
    .single();
  const failed = dbError(error);
  if (failed) return failed;
  const { error: stError } = await db.from("stop_time").insert(
    parsed.value.stopTimes.map((st) => ({ trip_id: trip!.id, route_stop_id: st.routeStopId, arrival_min: st.minutes, departure_min: st.minutes, dataset: version.dataset })),
  );
  if (stError) {
    await db.from("trip").delete().eq("id", trip!.id);
    return dbError(stError)!;
  }
  refresh();
  return { ok: "운행편을 추가했습니다." };
}

export async function deleteTrip(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const id = String(formData.get("id") ?? "");
  const { data: trip } = await db.from("trip").select("timetable_version(status)").eq("id", id).maybeSingle();
  if (!trip) return { error: "운행편을 찾을 수 없습니다." };
  if ((trip.timetable_version as unknown as { status: string }).status !== "DRAFT") return { error: "작성 중 버전의 운행편만 지울 수 있습니다." };
  const { error } = await db.from("trip").delete().eq("id", id);
  return dbError(error) ?? (refresh(), { ok: "운행편을 지웠습니다." });
}

/** 이 버전의 운행편 검증 상태를 한꺼번에 바꾼다 (근거는 버전 단위로 한 번 기록) */
export async function verifyAllTrips(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db, userId } = await requireAdmin({ write: true });
  const versionId = String(formData.get("timetable_version_id") ?? "");
  const change = parseVerificationChange(formData.get("status"), formData.get("note"));
  if (!change.ok) return { error: change.error };
  const confirmed = change.value.status === "SOURCE_CHECKED" || change.value.status === "FIELD_VERIFIED";
  const { error } = await db
    .from("trip")
    .update({ verification_status: change.value.status, verified_at: confirmed ? new Date().toISOString() : null, verified_by: confirmed ? userId : null })
    .eq("timetable_version_id", versionId);
  const failed = dbError(error);
  if (failed) return failed;
  if (change.value.note) {
    await db.from("change_history").insert({
      entity_type: "timetable_version", entity_id: versionId, action: "VERIFY", changed_by: userId,
      summary: `운행편 전체 ${change.value.status}: ${change.value.note}`,
    });
  }
  updateTag(PUBLIC_TAG);
  return { ok: "운행편 검증 상태를 모두 바꿨습니다." };
}

/** 게시·보관·작성 중으로 되돌리기. 게시는 자동 검사에 오류가 없을 때만 허용한다. */
export async function changeTimetableStatus(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const versionId = String(formData.get("timetable_version_id") ?? "");
  const op = String(formData.get("op") ?? "");
  if (op === "publish") {
    const issues = await loadPublishIssues(db, versionId);
    if (!issues) return { error: "시간표 버전을 찾을 수 없습니다." };
    if (!canPublish(issues)) return { error: "자동 검사 오류를 먼저 고치세요." };
    const { error } = await db.from("timetable_version").update({ status: "PUBLISHED", published_at: new Date().toISOString() }).eq("id", versionId);
    return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: "게시했습니다." });
  }
  if (op === "archive" || op === "draft") {
    const { error } = await db.from("timetable_version").update({ status: op === "archive" ? "ARCHIVED" : "DRAFT" }).eq("id", versionId);
    return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: op === "archive" ? "보관했습니다." : "작성 중으로 되돌렸습니다." });
  }
  return { error: "알 수 없는 작업입니다." };
}

// ---------------------------------------------------------------- 사진

/**
 * 업로드가 끝난 객체를 photo 행으로 등록한다.
 * 파일은 브라우저에서 EXIF를 지운 JPEG로 바로 Storage에 올라오고, 여기서는 경로·유형을 검증한다.
 * 등록에 실패하면 올라간 객체를 지운다.
 */
export async function createPhoto(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db, userId } = await requireAdmin({ write: true });
  const pointId = String(formData.get("stop_point_id") ?? "");
  const key = String(formData.get("storage_key") ?? "");
  const photoType = String(formData.get("photo_type") ?? "") as PhotoType;
  const { data: point } = await db.from("stop_point").select("point_type, dataset").eq("id", pointId).maybeSingle();

  const fail = async (error: string): Promise<ActionState> => {
    if (key && point && isPhotoKeyFor(key, point.dataset, pointId)) await db.storage.from("photos").remove([key]);
    return { error };
  };
  if (!point) return { error: "지점을 찾을 수 없습니다." };
  if (!isPhotoKeyFor(key, point.dataset, pointId)) return { error: "업로드 경로가 올바르지 않습니다." };
  if (!allowedPhotoTypes(point.point_type).includes(photoType)) return fail("이 지점에 맞지 않는 사진 유형입니다.");
  const takenAt = String(formData.get("taken_at") ?? "");
  if (takenAt && !DATE_RE.test(takenAt)) return fail("촬영일 형식이 올바르지 않습니다.");
  const width = Number(formData.get("width")) || null;
  const height = Number(formData.get("height")) || null;
  const makePrimary = formData.get("is_primary") === "on";

  if (makePrimary) {
    await db.from("photo").update({ is_primary: false }).eq("stop_point_id", pointId).eq("photo_type", photoType);
  }
  const { error } = await db.from("photo").insert({
    stop_point_id: pointId,
    photo_type: photoType,
    storage_key: key,
    width,
    height,
    taken_at: takenAt || null,
    description: optionalText(formData.get("description")),
    direction_description: optionalText(formData.get("direction_description")),
    is_primary: makePrimary,
    uploaded_by: userId,
    dataset: point.dataset,
  });
  if (error) return fail(dbError(error)!.error!);
  updateTag(PUBLIC_TAG);
  return { ok: "사진을 등록했습니다." };
}

/** 대표 지정·숨기기·다시 보이기·삭제 */
export async function changePhoto(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const id = String(formData.get("id") ?? "");
  const op = String(formData.get("op") ?? "");
  const { data: photo } = await db.from("photo").select("id, stop_point_id, photo_type, storage_key").eq("id", id).maybeSingle();
  if (!photo) return { error: "사진을 찾을 수 없습니다." };

  let error: { message: string; code?: string } | null = null;
  if (op === "primary") {
    await db.from("photo").update({ is_primary: false }).eq("stop_point_id", photo.stop_point_id).eq("photo_type", photo.photo_type);
    ({ error } = await db.from("photo").update({ is_primary: true, is_active: true }).eq("id", id));
  } else if (op === "hide" || op === "show") {
    ({ error } = await db.from("photo").update({ is_active: op === "show", ...(op === "hide" ? { is_primary: false } : {}) }).eq("id", id));
  } else if (op === "delete") {
    ({ error } = await db.from("photo").delete().eq("id", id));
    if (!error) {
      const { error: storageError } = await db.storage.from("photos").remove([photo.storage_key]);
      if (storageError) return { error: `기록은 지웠지만 파일 삭제에 실패했습니다: ${storageError.message}` };
    }
  } else {
    return { error: "알 수 없는 작업입니다." };
  }
  return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: "반영했습니다." });
}

// ---------------------------------------------------------------- 공지

const SEVERITIES = ["INFO", "WARNING", "CRITICAL"] as const;

/** 공지 게시·종료 시각은 괌 현지 시각으로 입력받는다 */
export async function createNotice(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const title = parseRequiredText(formData.get("title"), "제목", 200);
  if (!title.ok) return { error: title.error };
  const content = parseRequiredText(formData.get("content"), "내용", 4000);
  if (!content.ok) return { error: content.error };
  const severity = String(formData.get("severity") ?? "INFO");
  if (!SEVERITIES.includes(severity as (typeof SEVERITIES)[number])) return { error: "중요도를 고르세요." };
  const publishAt = guamLocalInputToInstant(String(formData.get("publish_at") ?? ""));
  if (!publishAt) return { error: "게시 시작 시각을 입력하세요." };
  const expireText = String(formData.get("expire_at") ?? "");
  const expireAt = expireText ? guamLocalInputToInstant(expireText) : null;
  if (expireText && !expireAt) return { error: "게시 종료 시각 형식이 올바르지 않습니다." };
  if (expireAt && expireAt <= publishAt) return { error: "게시 종료는 시작보다 뒤여야 합니다." };

  const shuttleId = String(formData.get("shuttle_id") ?? "") || null;
  let ds = dataset(formData.get("dataset"));
  if (shuttleId) {
    const { data: shuttle } = await db.from("shuttle").select("dataset").eq("id", shuttleId).maybeSingle();
    if (!shuttle) return { error: "셔틀을 찾을 수 없습니다." };
    ds = shuttle.dataset; // 셔틀 공지는 셔틀의 데이터 구분을 따른다
  }
  const { error } = await db.from("notice").insert({
    shuttle_id: shuttleId,
    title: title.value,
    content: content.value,
    severity,
    publish_at: publishAt.toISOString(),
    expire_at: expireAt?.toISOString() ?? null,
    dataset: ds,
  });
  return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: "공지를 등록했습니다." });
}

/** 지금 내리기 / 삭제 */
export async function changeNotice(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const id = String(formData.get("id") ?? "");
  const op = String(formData.get("op") ?? "");
  if (op === "expire") {
    const { data: n } = await db.from("notice").select("publish_at").eq("id", id).maybeSingle();
    if (!n) return { error: "공지를 찾을 수 없습니다." };
    const now = new Date();
    // 아직 시작 전인 공지는 시작 시각을 당겨 종료 > 시작 조건을 지킨다
    const patch = new Date(n.publish_at) >= now
      ? { publish_at: new Date(now.getTime() - 60_000).toISOString(), expire_at: now.toISOString() }
      : { expire_at: now.toISOString() };
    const { error } = await db.from("notice").update(patch).eq("id", id);
    return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: "공지를 내렸습니다." });
  }
  if (op === "delete") {
    await db.from("translation").delete().eq("entity_type", "notice").eq("entity_id", id);
    const { error } = await db.from("notice").delete().eq("id", id);
    return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: "공지를 지웠습니다." });
  }
  return { error: "알 수 없는 작업입니다." };
}

// ---------------------------------------------------------------- 번역

const TRANSLATION_STATUSES = ["MACHINE", "DRAFT", "REVIEWED"] as const;

/**
 * 번역 저장. 원문 지문(source_hash)을 함께 저장해 원문 변경을 감지한다.
 * 값을 비우면 번역을 지운다(원문 또는 대체 언어로 표시됨).
 */
export async function saveTranslation(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db, userId } = await requireAdmin({ write: true });
  const entityType = String(formData.get("entity_type") ?? "");
  const entityId = String(formData.get("entity_id") ?? "");
  const fieldName = String(formData.get("field_name") ?? "");
  const localeCode = String(formData.get("locale_code") ?? "");
  const found = findTranslatable(entityType, fieldName);
  if (!found?.field) return { error: "번역할 수 없는 항목입니다." };
  const { data: locale } = await db.from("locale").select("code, is_default").eq("code", localeCode).maybeSingle();
  if (!locale || locale.is_default) return { error: "번역 언어가 올바르지 않습니다." };
  const status = String(formData.get("status") ?? "DRAFT");
  if (!TRANSLATION_STATUSES.includes(status as (typeof TRANSLATION_STATUSES)[number])) return { error: "번역 상태를 고르세요." };

  // entity_type·field_name은 위 허용 목록으로 검증했으므로 표·컬럼 이름으로 써도 안전하다
  const { data: row } = await db.from(entityType).select(`${fieldName}, dataset`).eq("id", entityId).maybeSingle();
  if (!row) return { error: "원문 항목을 찾을 수 없습니다." };
  const original = (row as unknown as Record<string, string | null>)[fieldName];
  if (!original?.trim()) return { error: "원문이 비어 있어 번역할 수 없습니다." };

  const value = String(formData.get("value") ?? "").trim();
  const key = { entity_type: entityType, entity_id: entityId, field_name: fieldName, locale_code: localeCode };
  if (!value) {
    const { error } = await db.from("translation").delete().match(key);
    return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: "번역을 지웠습니다." });
  }
  if (value.length > 4000) return { error: "번역이 너무 깁니다." };
  const reviewed = status === "REVIEWED";
  const { error } = await db.from("translation").upsert(
    {
      ...key,
      value,
      status,
      source_hash: sourceHash(original),
      reviewed_by: reviewed ? userId : null,
      reviewed_at: reviewed ? new Date().toISOString() : null,
      dataset: (row as unknown as { dataset: "PROD" | "TEST" }).dataset,
    },
    { onConflict: "entity_type,entity_id,field_name,locale_code" },
  );
  return dbError(error) ?? (updateTag(PUBLIC_TAG), { ok: "저장했습니다." });
}

// ---------------------------------------------------------------- 검증 상태

const VERIFIABLE_TABLES = ["shuttle", "stop", "stop_point", "route", "route_direction", "route_stop", "timetable_version", "service_calendar", "trip", "photo", "shuttle_eligibility"] as const;
type VerifiableTable = (typeof VERIFIABLE_TABLES)[number];

export async function changeVerification(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db, userId } = await requireAdmin({ write: true });
  const table = String(formData.get("table") ?? "") as VerifiableTable;
  if (!VERIFIABLE_TABLES.includes(table)) return { error: "대상이 올바르지 않습니다." };
  const id = String(formData.get("id") ?? "");
  const change = parseVerificationChange(formData.get("status"), formData.get("note"));
  if (!change.ok) return { error: change.error };

  const confirmed = change.value.status === "SOURCE_CHECKED" || change.value.status === "FIELD_VERIFIED";
  const { error } = await db
    .from(table)
    .update({
      verification_status: change.value.status,
      verified_at: confirmed ? new Date().toISOString() : null,
      verified_by: confirmed ? userId : null,
    })
    .eq("id", id);
  const failed = dbError(error);
  if (failed) return failed;

  if (change.value.note) {
    const { error: noteError } = await db.from("change_history").insert({
      entity_type: table,
      entity_id: id,
      action: "VERIFY",
      changed_by: userId,
      summary: `${change.value.status}: ${change.value.note}`,
    });
    if (noteError) return { error: `상태는 바뀌었지만 근거 기록에 실패했습니다: ${noteError.message}` };
  }
  updateTag(PUBLIC_TAG);
  return { ok: "검증 상태를 바꿨습니다." };
}

// ---------------------------------------------------------------- 공지 제안 (변경 감지)

/**
 * 제안을 공지로 게시한다. 한국어 원문은 공지에, 영어·일본어는 번역(초안 상태)으로 함께 저장한다.
 * 관리자가 고친 한국어 제목·내용을 그대로 쓰고, 번역은 자동 초안이므로 번역 화면에서 검토할 수 있다.
 */
export async function publishSuggestion(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db, userId } = await requireAdmin({ write: true });
  const id = String(formData.get("id") ?? "");
  const { data: sug } = await db.from("notice_suggestion").select("id, shuttle_id, status").eq("id", id).maybeSingle();
  if (!sug || sug.status !== "PENDING") return { error: "이미 처리된 제안입니다. 화면을 새로 고치세요." };

  const title = parseRequiredText(formData.get("title"), "제목", 200);
  if (!title.ok) return { error: title.error };
  const content = parseRequiredText(formData.get("content"), "내용", 4000);
  if (!content.ok) return { error: content.error };
  const severity = String(formData.get("severity") ?? "INFO");
  if (!SEVERITIES.includes(severity as (typeof SEVERITIES)[number])) return { error: "중요도를 고르세요." };
  const publishText = String(formData.get("publish_at") ?? "");
  const publishAt = publishText ? guamLocalInputToInstant(publishText) : new Date();
  if (!publishAt) return { error: "게시 시작 시각 형식이 올바르지 않습니다." };
  const expireText = String(formData.get("expire_at") ?? "");
  const expireAt = expireText ? guamLocalInputToInstant(expireText) : null;
  if (expireText && !expireAt) return { error: "게시 종료 시각 형식이 올바르지 않습니다." };
  if (expireAt && expireAt <= publishAt) return { error: "게시 종료는 시작보다 뒤여야 합니다." };

  const { data: notice, error } = await db
    .from("notice")
    .insert({
      shuttle_id: sug.shuttle_id,
      title: title.value,
      content: content.value,
      severity,
      publish_at: publishAt.toISOString(),
      expire_at: expireAt?.toISOString() ?? null,
      dataset: "PROD",
    })
    .select("id")
    .single();
  const failed = dbError(error);
  if (failed) return failed;

  const warnings: string[] = [];
  for (const locale of ["en", "ja"] as const) {
    const t = optionalText(formData.get(`title_${locale}`), 200);
    const c = optionalText(formData.get(`content_${locale}`), 4000);
    const rows = [
      t && { field_name: "title", value: t, source: title.value },
      c && { field_name: "content", value: c, source: content.value },
    ].filter(Boolean) as { field_name: string; value: string; source: string }[];
    if (!rows.length) continue;
    const { error: trError } = await db.from("translation").insert(
      rows.map((r) => ({
        entity_type: "notice",
        entity_id: notice!.id,
        field_name: r.field_name,
        locale_code: locale,
        value: r.value,
        status: "DRAFT" as const,
        source_hash: sourceHash(r.source),
        dataset: "PROD" as const,
      })),
    );
    if (trError) warnings.push(`${locale} 번역 저장 실패`);
  }

  const { error: resolveError } = await db
    .from("notice_suggestion")
    .update({ status: "PUBLISHED", notice_id: notice!.id, resolved_at: new Date().toISOString(), resolved_by: userId })
    .eq("id", id);
  updateTag(PUBLIC_TAG);
  if (resolveError) return { error: `공지는 게시했지만 제안 상태를 바꾸지 못했습니다: ${resolveError.message}` };
  refresh();
  return { ok: warnings.length ? `공지를 게시했습니다. (${warnings.join(", ")})` : "공지를 게시했습니다." };
}

export async function dismissSuggestion(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db, userId } = await requireAdmin({ write: true });
  const id = String(formData.get("id") ?? "");
  const reason = optionalText(formData.get("reason"), 200);
  const { error } = await db
    .from("notice_suggestion")
    .update({ status: "DISMISSED", dismissed_reason: reason, resolved_at: new Date().toISOString(), resolved_by: userId })
    .eq("id", id)
    .eq("status", "PENDING");
  if (error) return dbError(error)!;
  refresh();
  return { ok: "공지 없이 닫았습니다." };
}

// ---------------------------------------------------------------- 이용 혜택(JCB 카드 등)

const ELIGIBILITY_TYPES = ["JCB_CARD"] as const;

export async function saveEligibility(_: ActionState, formData: FormData): Promise<ActionState> {
  const { db } = await requireAdmin({ write: true });
  const id = String(formData.get("id") ?? "");
  const op = String(formData.get("op") ?? "save");
  if (op === "delete") {
    const { error } = await db.from("shuttle_eligibility").delete().eq("id", id);
    return dbError(error) ?? (updateTag(PUBLIC_TAG), refresh(), { ok: "지웠습니다." });
  }
  const type = String(formData.get("condition_type") ?? "");
  if (!ELIGIBILITY_TYPES.includes(type as (typeof ELIGIBILITY_TYPES)[number])) return { error: "혜택 종류를 고르세요." };
  const from = String(formData.get("effective_from") ?? "");
  const to = String(formData.get("effective_to") ?? "") || null;
  if (!DATE_RE.test(from)) return { error: "시작일을 입력하세요." };
  if (to && (!DATE_RE.test(to) || to < from)) return { error: "종료일은 시작일 이후여야 합니다." };
  const description = parseRequiredText(formData.get("description"), "설명", 500);
  if (!description.ok) return { error: description.error };
  const row = {
    condition_type: type,
    is_promotion: formData.get("is_promotion") === "on",
    description: description.value,
    effective_from: from,
    effective_to: to,
  };
  if (id) {
    const { error } = await db.from("shuttle_eligibility").update(row).eq("id", id);
    return dbError(error) ?? (updateTag(PUBLIC_TAG), refresh(), { ok: "저장했습니다." });
  }
  const shuttleId = String(formData.get("shuttle_id") ?? "");
  const { data: shuttle } = await db.from("shuttle").select("dataset").eq("id", shuttleId).maybeSingle();
  if (!shuttle) return { error: "셔틀을 선택하세요." };
  const { error } = await db.from("shuttle_eligibility").insert({ ...row, shuttle_id: shuttleId, dataset: shuttle.dataset });
  return dbError(error) ?? (updateTag(PUBLIC_TAG), refresh(), { ok: "추가했습니다. 출처 확인 후 검증 상태를 바꿔야 사용자에게 보입니다." });
}
