import { describe, expect, it } from "vitest";
import { locateBuses, nextDeparture } from "./bus-position";

const trips = [
  [600, 610, null, 630],
  [700, 710, 720, null],
];

describe("locateBuses", () => {
  it("운행 전·후에는 없다", () => {
    expect(locateBuses(trips, 599)).toEqual([]);
    expect(locateBuses(trips, 631)).toEqual([]);
  });
  it("정차 중이면 그 정류장", () => {
    expect(locateBuses(trips, 610.5)).toEqual([{ trip: 0, x: 1, atStop: 1, from: 1, to: 1, p: 0 }]);
  });
  it("구간 사이를 보간하고 건너뛴 정류장을 지나간다", () => {
    // 611 출발 → 630 도착, 인덱스 1 → 3
    const [p] = locateBuses(trips, 620.5);
    expect(p.atStop).toBeNull();
    expect(p.x).toBeCloseTo(2, 5);
    expect(p).toMatchObject({ from: 1, to: 3 });
    expect(p.p).toBeCloseTo(0.5, 5);
  });
  it("종점 도착 시각엔 종점에 있다", () => {
    expect(locateBuses(trips, 630)).toEqual([{ trip: 0, x: 3, atStop: 3, from: 3, to: 3, p: 0 }]);
  });
});

describe("nextDeparture", () => {
  it("다음 첫 출발", () => {
    expect(nextDeparture(trips, 640)).toBe(700);
    expect(nextDeparture(trips, 800)).toBeNull();
  });
});
