/**
 * 시간표 게시 전 자동 검사 (설계 12.1 보완 장치)
 * 이중 검토가 없으므로 오류(error)가 하나라도 있으면 게시를 차단한다.
 */

export interface RouteStopInput {
  id: string;
  sequence: number;
  boardingAllowed: boolean;
  alightingAllowed: boolean;
  boardingPointId: string | null;
  alightingPointId: string | null;
}

export interface StopTimeInput {
  routeStopId: string;
  arrivalMin: number | null;
  departureMin: number | null;
}

export interface TripInput {
  id: string;
  firstDepartureMin: number;
  stopTimes: readonly StopTimeInput[];
}

export interface PublishCheckInput {
  routeStops: readonly RouteStopInput[];
  trips: readonly TripInput[];
  /** 이 버전의 회차가 쓰는 캘린더가 하나라도 운행일을 가지는가 */
  calendarsHaveServiceDays: boolean;
}

export type PublishIssueCode =
  | "NO_TRIPS"
  | "SEQUENCE_GAP"
  | "BOARDING_POINT_MISSING"
  | "ALIGHTING_POINT_MISSING"
  | "UNKNOWN_ROUTE_STOP"
  | "TIME_REGRESSION"
  | "FIRST_DEPARTURE_MISMATCH"
  | "NO_SERVICE_DAYS";

export interface PublishIssue {
  code: PublishIssueCode;
  severity: "error" | "warning";
  tripId?: string;
  routeStopId?: string;
}

export function checkTimetableForPublish(input: PublishCheckInput): PublishIssue[] {
  const issues: PublishIssue[] = [];

  if (input.trips.length === 0) issues.push({ code: "NO_TRIPS", severity: "error" });
  if (!input.calendarsHaveServiceDays) issues.push({ code: "NO_SERVICE_DAYS", severity: "error" });

  const ordered = [...input.routeStops].sort((a, b) => a.sequence - b.sequence);
  ordered.forEach((rs, index) => {
    if (rs.sequence !== index + 1) {
      issues.push({ code: "SEQUENCE_GAP", severity: "warning", routeStopId: rs.id });
    }
    if (rs.boardingAllowed && !rs.boardingPointId) {
      issues.push({ code: "BOARDING_POINT_MISSING", severity: "error", routeStopId: rs.id });
    }
    if (rs.alightingAllowed && !rs.alightingPointId) {
      issues.push({ code: "ALIGHTING_POINT_MISSING", severity: "error", routeStopId: rs.id });
    }
  });

  const sequenceById = new Map(ordered.map((rs) => [rs.id, rs.sequence]));

  for (const trip of input.trips) {
    const times = [];
    for (const st of trip.stopTimes) {
      const seq = sequenceById.get(st.routeStopId);
      if (seq === undefined) {
        issues.push({ code: "UNKNOWN_ROUTE_STOP", severity: "error", tripId: trip.id, routeStopId: st.routeStopId });
        continue;
      }
      times.push({ seq, st });
    }
    times.sort((a, b) => a.seq - b.seq);

    let last: number | null = null;
    for (const { st } of times) {
      for (const value of [st.arrivalMin, st.departureMin]) {
        if (value === null) continue;
        if (last !== null && value < last) {
          issues.push({ code: "TIME_REGRESSION", severity: "error", tripId: trip.id, routeStopId: st.routeStopId });
        }
        last = value;
      }
    }

    const first = times[0]?.st;
    const firstTime = first?.departureMin ?? first?.arrivalMin;
    if (first && firstTime != null && firstTime !== trip.firstDepartureMin) {
      issues.push({ code: "FIRST_DEPARTURE_MISMATCH", severity: "error", tripId: trip.id });
    }
  }

  return issues;
}

export function canPublish(issues: readonly PublishIssue[]): boolean {
  return !issues.some((i) => i.severity === "error");
}
