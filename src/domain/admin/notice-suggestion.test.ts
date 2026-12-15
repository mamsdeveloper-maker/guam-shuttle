import { describe, expect, it } from "vitest";
import { draftNotice, draftNoticeAll, type RawChange } from "./notice-suggestion";

const rs = (over: Partial<RawChange>): RawChange => ({ entity: "route_stop", action: "UPDATE", route: "R", direction: "순환", ...over });

describe("공지 초안", () => {
  it("노선: 정차 추가·제외·순서 변경을 합쳐서 보여 준다", () => {
    const d = draftNotice("ROUTE_CHANGED", [
      rs({ id: "a", action: "INSERT", stop: "Hilton", seq_to: 3 }),
      rs({ id: "b", action: "DELETE", stop: "Nikko", seq_from: 5 }),
      rs({ id: "c", stop: "Kmart", seq_from: 2, seq_to: 4 }),
    ], "DONKI", "ko")!;
    expect(d.severity).toBe("WARNING");
    expect(d.title).toContain("노선이 변경");
    expect(d.content).toContain("Hilton 정차 추가 (3번째)");
    expect(d.content).toContain("Nikko 정차 제외");
    expect(d.content).toContain("Kmart 정차 순서 변경 (2번째 → 4번째)");
  });

  it("노선: 추가했다가 지우거나 제자리로 돌린 정차는 빼고, 비면 null", () => {
    expect(draftNotice("ROUTE_CHANGED", [rs({ id: "a", action: "INSERT", stop: "X", seq_to: 2 }), rs({ id: "a", action: "DELETE", stop: "X", seq_from: 2 })], "S", "ko")).toBeNull();
    expect(draftNotice("ROUTE_CHANGED", [rs({ id: "a", stop: "X", seq_from: 2, seq_to: 3 }), rs({ id: "a", stop: "X", seq_from: 3, seq_to: 2 })], "S", "ko")).toBeNull();
  });

  it("노선: 같은 정류장이 두 번 나와도 정차 id로 구분한다", () => {
    const d = draftNotice("ROUTE_CHANGED", [rs({ id: "first", stop: "D", seq_from: 1, seq_to: 2 }), rs({ id: "last", stop: "D", seq_from: 12, seq_to: 12 })], "S", "ko")!;
    expect(d.content.match(/D 정차 순서 변경/g)).toHaveLength(1);
  });

  it("기간 변경: 종료일이 당겨지면 주의, 늘어나면 안내", () => {
    const shorter = draftNotice("PERIOD_CHANGED", [{ entity: "service_calendar", action: "UPDATE", calendar: "WK", from_before: "2026-12-11", to_before: "2027-12-31", from: "2026-12-11", to: "2027-06-30" }], "S", "ko")!;
    expect(shorter.severity).toBe("WARNING");
    expect(shorter.content).toContain("2026년 12월 11일 ~ 2027년 12월 31일 → 2026년 12월 11일 ~ 2027년 6월 30일");
    const longer = draftNotice("PERIOD_CHANGED", [{ entity: "service_calendar", action: "UPDATE", calendar: "WK", from_before: "2026-12-11", to_before: "2027-06-30", from: "2026-12-11", to: "2027-12-31" }], "S", "ko")!;
    expect(longer.severity).toBe("INFO");
  });

  it("기간 변경: 되돌려서 결과가 같으면 null", () => {
    const c = { entity: "service_calendar", action: "UPDATE", calendar: "WK" };
    expect(draftNotice("PERIOD_CHANGED", [{ ...c, from_before: "2026-12-11", to_before: "2027-01-31", from: "2026-12-11", to: "2027-03-31" }, { ...c, from_before: "2026-12-11", to_before: "2027-03-31", from: "2026-12-11", to: "2027-01-31" }], "S", "ko")).toBeNull();
  });

  it("운행 요일: 월~일 배열을 요일 이름으로", () => {
    const d = draftNotice("SCHEDULE_CHANGED", [{ entity: "service_calendar", action: "UPDATE", days_before: [true, true, true, true, true, true, false], days: [true, true, true, true, true, false, false] }], "S", "ko")!;
    expect(d.content).toContain("월, 화, 수, 목, 금, 토 → 월, 화, 수, 목, 금");
  });

  it("예외일: 운휴는 주의, 추가→삭제는 제외, 삭제는 정상화 안내", () => {
    const d = draftNotice("EXCEPTION", [
      { entity: "calendar_exception", action: "INSERT", date: "2026-12-25", type: 2, reason: "크리스마스" },
      { entity: "calendar_exception", action: "INSERT", date: "2026-12-31", type: 1 },
      { entity: "calendar_exception", action: "DELETE", date: "2026-12-31", type: 1 },
      { entity: "calendar_exception", action: "DELETE", date: "2027-01-01", type: 2 },
    ], "S", "ko")!;
    expect(d.severity).toBe("WARNING");
    expect(d.content).toContain("2026년 12월 25일: 운행하지 않습니다 (크리스마스)");
    expect(d.content).not.toContain("12월 31일");
    expect(d.content).toContain("2027년 1월 1일: 예외가 취소");
  });

  it("혜택: JCB 기간 연장은 안내, 삭제는 주의", () => {
    const ext = draftNotice("BENEFIT_CHANGED", [{ entity: "shuttle_eligibility", action: "UPDATE", type: "JCB_CARD", from_before: "2026-11-01", to_before: "2027-03-31", from: "2026-11-01", to: "2027-06-30" }], "JCB Shopping Mall Shuttle", "ko")!;
    expect(ext.severity).toBe("INFO");
    expect(ext.content).toContain("JCB 카드 무료 탑승 이용 기간이 변경되었습니다");
    const del = draftNotice("BENEFIT_CHANGED", [{ entity: "shuttle_eligibility", action: "DELETE", type: "JCB_CARD" }], "S", "ko")!;
    expect(del.severity).toBe("WARNING");
    expect(del.content).toContain("종료되었습니다");
  });

  it("세 언어 초안을 함께 만든다", () => {
    const all = draftNoticeAll("TIMETABLE_CHANGED", [{ entity: "timetable_version", action: "PUBLISH", name: "2027-01판", from: "2027-01-01", to: null }], "S")!;
    expect(all.ko.content).toContain("2027년 1월 1일부터 적용");
    expect(all.en.content).toContain("applies from Jan 1, 2027");
    expect(all.ja.content).toContain("2027年1月1日から適用");
  });
});
