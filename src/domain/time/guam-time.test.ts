import { describe, expect, it } from "vitest";
import {
  addDays,
  formatGuamDateTime,
  guamLocalInputToInstant,
  formatServiceMinutes,
  guamOffsetMinutes,
  parseServiceTime,
  serviceTimeToInstant,
  toGuamLocal,
  weekdayOf,
} from "./guam-time";

describe("guam-time", () => {
  it("괌은 UTC+10이며 연중 서머타임이 없다", () => {
    expect(guamOffsetMinutes(new Date("2027-01-15T00:00:00Z"))).toBe(600);
    expect(guamOffsetMinutes(new Date("2027-07-15T00:00:00Z"))).toBe(600);
  });

  it("UTC 시각을 괌 현지 날짜·경과 분으로 바꾼다 (날짜 경계)", () => {
    // UTC 12-31 15:30 = 괌 01-01 01:30
    expect(toGuamLocal(new Date("2026-12-31T15:30:00Z"))).toEqual({ date: "2027-01-01", minutes: 90 });
    // UTC 13:59 = 괌 23:59 같은 날
    expect(toGuamLocal(new Date("2026-12-31T13:59:00Z"))).toEqual({ date: "2026-12-31", minutes: 1439 });
  });

  it("운행일 + 경과 분을 절대 시각으로 바꾼다", () => {
    expect(serviceTimeToInstant("2027-03-01", 9 * 60).toISOString()).toBe("2027-02-28T23:00:00.000Z");
  });

  it("자정 넘김(≥1440)은 다음 날 시각이다", () => {
    const instant = serviceTimeToInstant("2027-03-01", 25 * 60 + 10);
    expect(toGuamLocal(instant)).toEqual({ date: "2027-03-02", minutes: 70 });
  });

  it("잘못된 날짜를 거부한다", () => {
    expect(() => serviceTimeToInstant("2027-02-30", 0)).toThrow();
    expect(() => serviceTimeToInstant("2027-2-1", 0)).toThrow();
  });

  it("시각 표시와 파싱", () => {
    expect(formatServiceMinutes(1510)).toEqual({ text: "01:10", dayOffset: 1 });
    expect(formatServiceMinutes(545)).toEqual({ text: "09:05", dayOffset: 0 });
    expect(parseServiceTime("25:10")).toBe(1510);
    expect(() => parseServiceTime("9:75")).toThrow();
  });

  it("날짜 계산과 요일", () => {
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(weekdayOf("2027-01-01")).toBe(5); // 금요일
  });
});


describe("guamLocalInputToInstant / formatGuamDateTime", () => {
  it("괌 09:00 = UTC 전날 23:00", () => {
    expect(guamLocalInputToInstant("2027-01-01T09:00")?.toISOString()).toBe("2026-12-31T23:00:00.000Z");
  });
  it("잘못된 값은 null", () => {
    expect(guamLocalInputToInstant("2027-02-30T09:00")).toBeNull();
    expect(guamLocalInputToInstant("2027-01-01 09:00")).toBeNull();
    expect(guamLocalInputToInstant("2027-01-01T24:00")).toBeNull();
  });
  it("왕복 표시", () => {
    expect(formatGuamDateTime(new Date("2026-12-31T23:00:00Z"))).toBe("2027-01-01 09:00");
  });
});
