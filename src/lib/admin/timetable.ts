import "server-only";
import type { AdminContext } from "./auth";
import { checkTimetableForPublish, type PublishIssue } from "@/domain/timetable/publish-checks";
import { hasServiceDayBetween } from "@/domain/timetable/service-calendar";

type Db = AdminContext["db"];

export const ISSUE_LABELS: Record<PublishIssue["code"], string> = {
  NO_TRIPS: "운행편이 없습니다.",
  NO_SERVICE_DAYS: "유효 기간 안에 운행일이 하루도 없습니다. 운행 요일·기간·예외일을 확인하세요.",
  SEQUENCE_GAP: "정차 번호가 1부터 이어지지 않습니다.",
  BOARDING_POINT_MISSING: "승차 가능한 정차에 승차 지점이 없습니다.",
  ALIGHTING_POINT_MISSING: "하차 가능한 정차에 하차 지점이 없습니다.",
  UNKNOWN_ROUTE_STOP: "운행편 시각이 이 방향에 없는 정차를 가리킵니다.",
  TIME_REGRESSION: "운행편 안에서 시각이 거꾸로 갑니다.",
  FIRST_DEPARTURE_MISMATCH: "운행편 출발 시각이 첫 정차 시각과 다릅니다.",
};

/** 게시 전 검사: 방향별로 정차·운행편을 모아 순수 검사 함수에 넘긴다 */
export async function loadPublishIssues(db: Db, versionId: string): Promise<PublishIssue[] | null> {
  const { data: version } = await db.from("timetable_version").select("id, valid_from, valid_to").eq("id", versionId).maybeSingle();
  if (!version) return null;
  const { data: trips } = await db
    .from("trip")
    .select("id, direction_id, calendar_id, first_departure_min, stop_time(route_stop_id, arrival_min, departure_min)")
    .eq("timetable_version_id", versionId);
  const tripRows = trips ?? [];
  if (!tripRows.length) return checkTimetableForPublish({ routeStops: [], trips: [], calendarsHaveServiceDays: true });

  const directionIds = [...new Set(tripRows.map((t) => t.direction_id))];
  const calendarIds = [...new Set(tripRows.map((t) => t.calendar_id))];
  const [{ data: routeStops }, { data: calendars }, { data: exceptions }] = await Promise.all([
    db.from("route_stop")
      .select("id, direction_id, sequence, boarding_allowed, alighting_allowed, boarding_point_id, alighting_point_id")
      .in("direction_id", directionIds),
    db.from("service_calendar").select("*").in("id", calendarIds),
    db.from("calendar_exception").select("calendar_id, service_date, exception_type").in("calendar_id", calendarIds),
  ]);

  const calendarsHaveServiceDays = (calendars ?? []).some((c) =>
    hasServiceDayBetween(
      { ...c, startDate: c.start_date, endDate: c.end_date },
      (exceptions ?? []).filter((e) => e.calendar_id === c.id).map((e) => ({ serviceDate: e.service_date, exceptionType: e.exception_type as 1 | 2 })),
      version.valid_from,
      version.valid_to,
    ),
  );

  const issues: PublishIssue[] = [];
  for (const directionId of directionIds) {
    const dirIssues = checkTimetableForPublish({
      calendarsHaveServiceDays: true,
      routeStops: (routeStops ?? [])
        .filter((r) => r.direction_id === directionId)
        .map((r) => ({
          id: r.id,
          sequence: r.sequence,
          boardingAllowed: r.boarding_allowed,
          alightingAllowed: r.alighting_allowed,
          boardingPointId: r.boarding_point_id,
          alightingPointId: r.alighting_point_id,
        })),
      trips: tripRows
        .filter((t) => t.direction_id === directionId)
        .map((t) => ({
          id: t.id,
          firstDepartureMin: t.first_departure_min,
          stopTimes: (t.stop_time ?? []).map((s) => ({ routeStopId: s.route_stop_id, arrivalMin: s.arrival_min, departureMin: s.departure_min })),
        })),
    });
    issues.push(...dirIssues);
  }
  if (!calendarsHaveServiceDays) issues.unshift({ code: "NO_SERVICE_DAYS", severity: "error" });
  return issues;
}
