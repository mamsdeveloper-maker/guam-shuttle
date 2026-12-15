import { describe, expect, it } from "vitest";
import { eligibilityStatus } from "./eligibility";

describe("eligibilityStatus", () => {
  it("기간 안(양 끝 포함)이면 active", () => {
    expect(eligibilityStatus("2026-11-01", "2027-03-31", "2026-12-15")).toBe("active");
    expect(eligibilityStatus("2026-11-01", "2027-03-31", "2026-11-01")).toBe("active");
    expect(eligibilityStatus("2026-11-01", "2027-03-31", "2027-03-31")).toBe("active");
  });
  it("시작 전은 upcoming, 끝난 뒤는 ended", () => {
    expect(eligibilityStatus("2026-11-01", "2027-03-31", "2026-10-31")).toBe("upcoming");
    expect(eligibilityStatus("2026-11-01", "2027-03-31", "2027-04-01")).toBe("ended");
  });
  it("종료일이 없으면 계속 active", () => {
    expect(eligibilityStatus("2026-11-01", null, "2030-01-01")).toBe("active");
  });
});
