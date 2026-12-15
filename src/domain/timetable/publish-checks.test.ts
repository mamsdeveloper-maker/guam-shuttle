import { describe, expect, it } from "vitest";
import { canPublish, checkTimetableForPublish, type PublishCheckInput } from "./publish-checks";

// TEST 데이터: 실제 운행 정보가 아님
const base: PublishCheckInput = {
  calendarsHaveServiceDays: true,
  routeStops: [
    { id: "rs1", sequence: 1, boardingAllowed: true, alightingAllowed: false, boardingPointId: "p1", alightingPointId: null },
    { id: "rs2", sequence: 2, boardingAllowed: true, alightingAllowed: true, boardingPointId: "p2", alightingPointId: "p2" },
    { id: "rs3", sequence: 3, boardingAllowed: false, alightingAllowed: true, boardingPointId: null, alightingPointId: "p3" },
  ],
  trips: [
    {
      id: "t1",
      firstDepartureMin: 600,
      stopTimes: [
        { routeStopId: "rs1", arrivalMin: null, departureMin: 600 },
        { routeStopId: "rs2", arrivalMin: 610, departureMin: 611 },
        { routeStopId: "rs3", arrivalMin: 620, departureMin: null },
      ],
    },
  ],
};

describe("checkTimetableForPublish", () => {
  it("정상 시간표는 게시할 수 있다", () => {
    const issues = checkTimetableForPublish(base);
    expect(issues).toEqual([]);
    expect(canPublish(issues)).toBe(true);
  });

  it("시각이 거꾸로 가면 차단한다", () => {
    const trips = [{ ...base.trips[0], stopTimes: [
      { routeStopId: "rs1", arrivalMin: null, departureMin: 600 },
      { routeStopId: "rs2", arrivalMin: 590, departureMin: 591 },
    ] }];
    const issues = checkTimetableForPublish({ ...base, trips });
    expect(issues.map((i) => i.code)).toContain("TIME_REGRESSION");
    expect(canPublish(issues)).toBe(false);
  });

  it("자정 넘김 시각은 역행이 아니다", () => {
    const trips = [{ id: "t2", firstDepartureMin: 1430, stopTimes: [
      { routeStopId: "rs1", arrivalMin: null, departureMin: 1430 },
      { routeStopId: "rs2", arrivalMin: 1445, departureMin: 1446 },
    ] }];
    expect(canPublish(checkTimetableForPublish({ ...base, trips }))).toBe(true);
  });

  it("승차 지점이 없으면 차단한다", () => {
    const routeStops = base.routeStops.map((rs) => (rs.id === "rs1" ? { ...rs, boardingPointId: null } : rs));
    const issues = checkTimetableForPublish({ ...base, routeStops });
    expect(issues).toContainEqual({ code: "BOARDING_POINT_MISSING", severity: "error", routeStopId: "rs1" });
  });

  it("운행일이 없거나 회차가 없으면 차단한다", () => {
    expect(canPublish(checkTimetableForPublish({ ...base, calendarsHaveServiceDays: false }))).toBe(false);
    expect(canPublish(checkTimetableForPublish({ ...base, trips: [] }))).toBe(false);
  });

  it("첫 출발 시각 불일치와 다른 방향 정류장을 잡는다", () => {
    const trips = [{ id: "t3", firstDepartureMin: 605, stopTimes: [
      { routeStopId: "rs1", arrivalMin: null, departureMin: 600 },
      { routeStopId: "other", arrivalMin: 610, departureMin: 610 },
    ] }];
    const codes = checkTimetableForPublish({ ...base, trips }).map((i) => i.code);
    expect(codes).toContain("FIRST_DEPARTURE_MISMATCH");
    expect(codes).toContain("UNKNOWN_ROUTE_STOP");
  });

  it("순번 공백은 경고만 한다", () => {
    const routeStops = base.routeStops.map((rs) => (rs.id === "rs3" ? { ...rs, sequence: 5 } : rs));
    const issues = checkTimetableForPublish({ ...base, routeStops });
    expect(issues).toContainEqual({ code: "SEQUENCE_GAP", severity: "warning", routeStopId: "rs3" });
    expect(canPublish(issues)).toBe(true);
  });
});
