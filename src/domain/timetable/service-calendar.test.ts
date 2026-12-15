import { describe, expect, it } from "vitest";
import { isCalendarActive, isSuspendedAt, isVersionValidOn, runsOn, type ServiceCalendar } from "./service-calendar";

// TEST 데이터: 실제 운행 정보가 아님
const weekdaysOnly: ServiceCalendar = {
  monday: true,
  tuesday: true,
  wednesday: true,
  thursday: true,
  friday: true,
  saturday: false,
  sunday: false,
  startDate: "2027-01-01",
  endDate: "2027-06-30",
};

describe("service-calendar", () => {
  it("요일과 기간으로 판정한다", () => {
    expect(isCalendarActive(weekdaysOnly, [], "2027-01-04")).toBe(true); // 월
    expect(isCalendarActive(weekdaysOnly, [], "2027-01-02")).toBe(false); // 토
    expect(isCalendarActive(weekdaysOnly, [], "2026-12-31")).toBe(false); // 기간 전
    expect(isCalendarActive(weekdaysOnly, [], "2027-07-01")).toBe(false); // 기간 후
  });

  it("예외일이 요일 규칙보다 우선한다", () => {
    expect(isCalendarActive(weekdaysOnly, [{ serviceDate: "2027-01-04", exceptionType: 2 }], "2027-01-04")).toBe(false);
    expect(isCalendarActive(weekdaysOnly, [{ serviceDate: "2027-01-02", exceptionType: 1 }], "2027-01-02")).toBe(true);
    // 기간 밖이라도 운행 추가 예외는 적용
    expect(isCalendarActive(weekdaysOnly, [{ serviceDate: "2027-07-03", exceptionType: 1 }], "2027-07-03")).toBe(true);
  });

  it("게시되지 않았거나 유효 기간 밖의 시간표 버전은 운행하지 않는다", () => {
    const published = { status: "PUBLISHED" as const, validFrom: "2027-01-01", validTo: "2027-03-31" };
    expect(isVersionValidOn(published, "2027-02-01")).toBe(true);
    expect(isVersionValidOn(published, "2027-04-01")).toBe(false);
    expect(isVersionValidOn({ ...published, status: "DRAFT" }, "2027-02-01")).toBe(false);
    expect(isVersionValidOn({ ...published, validTo: null }, "2030-01-01")).toBe(true);
    expect(runsOn(weekdaysOnly, [], published, "2027-04-05")).toBe(false);
    expect(runsOn(weekdaysOnly, [], published, "2027-03-01")).toBe(true);
  });

  it("운행 중단 기간을 판정한다 (종료 시각 미포함)", () => {
    const s = [{ effectiveFrom: new Date("2027-01-01T00:00:00Z"), effectiveTo: new Date("2027-01-01T05:00:00Z") }];
    expect(isSuspendedAt(s, new Date("2027-01-01T04:59:00Z"))).toBe(true);
    expect(isSuspendedAt(s, new Date("2027-01-01T05:00:00Z"))).toBe(false);
    expect(isSuspendedAt([{ effectiveFrom: new Date("2027-01-01T00:00:00Z"), effectiveTo: null }], new Date("2030-01-01T00:00:00Z"))).toBe(true);
  });
});
