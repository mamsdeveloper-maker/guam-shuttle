import { describe, expect, it } from "vitest";
import { Planner, planItinerary, type PlannerStop, type PlannerTrip } from "./plan";
import { parseServiceTime as t } from "../time/guam-time";

// 실제 게시 데이터 일부 (월~토)
const stops: PlannerStop[] = [
  { id: "GRS-13", name: "Outlets", lat: 13.489952, lng: 144.782947 },
  { id: "GRS-26", name: "Donki(GRS)", lat: 13.492889, lng: 144.793365 },
  { id: "GRS-25", name: "Kmart", lat: 13.5005, lng: 144.799658 },
  { id: "GRS-22", name: "Micronesia", lat: 13.520608, lng: 144.816861 },
  { id: "GRS-04", name: "Dusit", lat: 13.51511, lng: 144.806259 },
  { id: "GRS-08", name: "PIC(GRS)", lat: 13.502308, lng: 144.793219 },
  { id: "VOD-00", name: "Village of DONKI", lat: 13.492549, lng: 144.794283 },
  { id: "VOD-09", name: "PIC(DONKI)", lat: 13.502762, lng: 144.793956 },
  { id: "VOD-10", name: "Hilton", lat: 13.505149, lng: 144.785902 },
];
const grs = { code: "GRS-MALL", name: "Shopping Mall", color: "#D7262E" };
const donki = { code: "DONKI-FREE", name: "DONKI", color: "#2F6BD8" };
const trip = (id: string, shuttle: PlannerTrip["shuttle"], calls: [string, string][]): PlannerTrip =>
  ({ id, shuttle, calls: calls.map(([stopId, time]) => ({ stopId, min: t(time) })) });

const trips: PlannerTrip[] = [
  trip("g1", grs, [["GRS-13", "11:35"], ["GRS-26", "11:45"], ["GRS-25", "11:55"], ["GRS-22", "12:15"], ["GRS-04", "12:25"], ["GRS-25", "12:35"], ["GRS-08", "12:40"], ["GRS-13", "12:50"]]),
  trip("g2", grs, [["GRS-13", "13:00"], ["GRS-26", "13:10"], ["GRS-25", "13:20"], ["GRS-22", "13:40"], ["GRS-04", "13:50"], ["GRS-25", "14:00"], ["GRS-08", "14:05"], ["GRS-13", "14:15"]]),
  trip("d12", donki, [["VOD-00", "12:00"], ["GRS-04", "12:35"], ["VOD-09", "12:41"], ["VOD-10", "12:45"], ["VOD-00", "12:55"]]),
  trip("d20", donki, [["VOD-00", "20:00"], ["GRS-04", "20:35"], ["VOD-09", "20:41"], ["VOD-10", "20:45"], ["VOD-00", "20:55"]]),
  trip("d21", donki, [["VOD-00", "21:00"], ["GRS-04", "21:23"], ["VOD-09", "21:29"], ["VOD-10", "21:31"], ["VOD-00", "21:41"]]),
];
const planner = new Planner(stops, trips);

describe("Planner.earliest", () => {
  it("한 셔틀로 바로 가는 경로", () => {
    const j = planner.earliest("GRS-22", "GRS-04", t("12:00"))!;
    expect(j.arr).toBe(t("12:25"));
    expect(j.legs).toHaveLength(1);
  });

  it("다른 셔틀이 더 빠르면 그 셔틀을 고른다 (Dusit → 돈키는 돈키 셔틀)", () => {
    const j = planner.earliest("GRS-04", "VOD-00", t("12:30"))!;
    expect(j.arr).toBe(t("12:55"));
    expect(j.legs[0]).toMatchObject({ kind: "ride", dep: t("12:35") });
    expect(j.legs[0].kind === "ride" && j.legs[0].trip.shuttle.code).toBe("DONKI-FREE");
  });

  it("순환 노선 종점에서 다음 편으로 이어 탄다", () => {
    const j = planner.earliest("GRS-08", "GRS-25", t("12:00"))!;
    expect(j.arr).toBe(t("13:20"));
    expect(j.legs.filter((l) => l.kind === "ride")).toHaveLength(2);
  });

  it("가까운 다른 셔틀 정류장은 걸어서 갈아탄다", () => {
    // Micronesia → Dusit(GRS) → 돈키 셔틀 → PIC(DONKI) 하차 후 PIC(GRS)까지 걷기 없이 도착 정류장이 PIC(DONKI)
    const j = planner.earliest("GRS-04", "GRS-08", t("20:30"))!;
    expect(j.legs.at(-1)).toMatchObject({ kind: "walk", to: "GRS-08" });
    expect(j.legs[0]).toMatchObject({ kind: "ride", dep: t("20:35") });
  });

  it("같은 편은 걷지 않고 지금 정류장에서 탄다", () => {
    const withWestin = new Planner(
      [...stops, { id: "VOD-04", name: "Westin", lat: 13.517941, lng: 144.807468 }],
      [trip("d13", donki, [["VOD-00", "13:00"], ["VOD-04", "13:33"], ["GRS-04", "13:35"], ["VOD-09", "13:41"], ["VOD-00", "13:55"]])],
    );
    const j = withWestin.earliest("GRS-04", "VOD-00", t("13:25"))!;
    expect(j.legs).toHaveLength(1);
    expect(j.legs[0]).toMatchObject({ kind: "ride", from: "GRS-04", dep: t("13:35") });
  });

  it("장소(여러 정류장)로 찾으면 그 장소의 어느 정류장에서든 내리고 걷지 않는다", () => {
    const j = planner.earliest("GRS-04", ["GRS-08", "VOD-09"], t("21:00"))!;
    expect(j.arr).toBe(t("21:29"));
    expect(j.legs).toHaveLength(1);
    expect(j.legs[0]).toMatchObject({ kind: "ride", to: "VOD-09" });
  });

  it("운행이 끝났으면 null", () => {
    expect(planner.earliest("GRS-22", "GRS-04", t("22:00"))).toBeNull();
  });
});

describe("Planner.latestDeparture (막차)", () => {
  it("Dusit → PIC 막차는 돈키 셔틀 21:23", () => {
    const j = planner.latestDeparture("GRS-04", "GRS-08")!;
    expect(j.dep).toBe(t("21:23"));
  });

  it("도착 제한이 있으면 그 전에 도착하는 마지막 편", () => {
    const j = planner.latestDeparture("GRS-04", "VOD-00", t("21:00"))!;
    expect(j.arr).toBeLessThanOrEqual(t("21:00"));
    expect(j.dep).toBe(t("20:35"));
  });
});

describe("planItinerary", () => {
  it("병행: Micronesia → Dusit → 돈키", () => {
    const steps = planItinerary(planner, ["GRS-22", "GRS-04", "VOD-00"], t("12:00"), [0, 5, 0]);
    expect(steps[0].journey!.arr).toBe(t("12:25"));
    expect(steps[1].journey!.dep).toBe(t("12:35"));
    expect(steps[1].journey!.arr).toBe(t("12:55"));
    // 막차 기준: Dusit을 21:23에는 떠나야 돈키에 간다
    expect(steps[1].leaveBy!.dep).toBe(t("21:23"));
  });

  it("막차: 뒤 일정이 앞 장소의 출발 마감을 당긴다", () => {
    // Kmart → Dusit → PIC, Dusit에서 60분 머묾
    const steps = planItinerary(planner, ["GRS-25", "GRS-04", "GRS-08"], t("11:00"), [0, 60, 0]);
    expect(steps[1].leaveBy!.dep).toBe(t("21:23"));
    // Dusit을 21:23에 떠나려면 20:23까지 도착해야 하므로 Kmart 출발은 13:20 편(13:50 도착)이 마지막
    expect(steps[0].leaveBy!.arr).toBeLessThanOrEqual(t("20:23"));
    expect(steps[0].leaveBy!.dep).toBe(t("13:20"));
  });
});
