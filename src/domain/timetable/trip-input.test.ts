import { describe, expect, it } from "vitest";
import { parseTripTimes } from "./trip-input";
import { hasServiceDayBetween } from "./service-calendar";

const e = (sequence: number, text: string) => ({ routeStopId: `rs${sequence}`, sequence, text });

describe("parseTripTimes", () => {
  it("빈 칸은 건너뛰고 첫 시각을 출발 시각으로", () => {
    const r = parseTripTimes([e(2, ""), e(1, "07:30"), e(3, "07:50")]);
    expect(r).toEqual({ ok: true, value: { firstDepartureMin: 450, stopTimes: [{ routeStopId: "rs1", minutes: 450 }, { routeStopId: "rs3", minutes: 470 }] } });
  });
  it("자정 넘김 24:10 허용", () => {
    const r = parseTripTimes([e(1, "23:50"), e(2, "24:10")]);
    expect(r.ok && r.value.stopTimes[1].minutes).toBe(1450);
  });
  it("시각 역행·형식 오류·한 곳만 입력은 오류", () => {
    expect(parseTripTimes([e(1, "08:00"), e(2, "07:59")]).ok).toBe(false);
    expect(parseTripTimes([e(1, "7시"), e(2, "08:00")]).ok).toBe(false);
    expect(parseTripTimes([e(1, "08:00"), e(2, "")]).ok).toBe(false);
  });
});

describe("hasServiceDayBetween", () => {
  const weekdaysOnly = { monday: true, tuesday: true, wednesday: true, thursday: true, friday: true, saturday: false, sunday: false, startDate: "2026-01-01", endDate: "2026-12-31" };
  it("기간 안에 평일이 있으면 true", () => {
    expect(hasServiceDayBetween(weekdaysOnly, [], "2026-12-12", "2026-12-14")).toBe(true); // 12-14 월
  });
  it("주말만 있는 기간이면 false, 운행 추가 예외가 있으면 true", () => {
    expect(hasServiceDayBetween(weekdaysOnly, [], "2026-12-12", "2026-12-13")).toBe(false);
    expect(hasServiceDayBetween(weekdaysOnly, [{ serviceDate: "2026-12-13", exceptionType: 1 }], "2026-12-12", "2026-12-13")).toBe(true);
  });
});
