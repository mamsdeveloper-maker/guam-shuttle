import { describe, expect, it } from "vitest";
import { groupPlaces } from "./places";

// 실제 등록 좌표
const stops = [
  { id: "GRS-08", name: "Pacific Islands Club", lat: 13.50230785661121, lng: 144.7932190532633 },
  { id: "VOD-09", name: "Pacific Islands Club (PIC)", lat: 13.502762176358722, lng: 144.7939556538992 },
  { id: "GRS-26", name: "Village of DONKI", lat: 13.49288928152789, lng: 144.79336515377938 },
  { id: "VOD-00", name: "Village of DONKI", lat: 13.492548526732348, lng: 144.7942829531597 },
  { id: "GRS-21", name: "JP Superstore", lat: 13.515744631062203, lng: 144.80734280955792 },
  { id: "GRS-04", name: "Dusit Place", lat: 13.515109967609398, lng: 144.80625901816643 },
  { id: "VOD-08", name: "Holiday Resort Guam", lat: 13.505938279675544, lng: 144.79996298139164 },
];

describe("groupPlaces", () => {
  const places = groupPlaces(stops);
  const of = (id: string) => places.find((p) => p.stopIds.includes(id))!;

  it("같은 호텔의 두 셔틀 정류장을 묶는다", () => {
    expect(of("GRS-08").stopIds).toEqual(["GRS-08", "VOD-09"]);
    expect(of("GRS-08").name).toBe("Pacific Islands Club");
  });

  it("돈키 두 정류장을 묶는다", () => {
    expect(of("VOD-00").stopIds).toEqual(["GRS-26", "VOD-00"]);
  });

  it("가깝지만 다른 장소는 묶지 않는다", () => {
    expect(of("GRS-21").stopIds).toEqual(["GRS-21"]);
    expect(of("GRS-04").stopIds).toEqual(["GRS-04"]);
  });

  it("전체 장소 수", () => {
    expect(places).toHaveLength(5);
  });
});
