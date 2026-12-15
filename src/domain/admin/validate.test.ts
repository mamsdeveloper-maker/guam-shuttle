import { describe, expect, it } from "vitest";
import { parseCode, parseCoordinate, parseVerificationChange, toWktPoint } from "./validate";

describe("admin validate", () => {
  it("괌 범위 좌표만 받는다", () => {
    expect(parseCoordinate("13.5", "144.8")).toEqual({ ok: true, value: { lat: 13.5, lng: 144.8 } });
    expect(parseCoordinate("144.8", "13.5").ok).toBe(false); // 위도·경도 뒤바뀜
    expect(parseCoordinate("", "144.8").ok).toBe(false);
    expect(parseCoordinate("abc", "144.8").ok).toBe(false);
  });

  it("WKT는 경도 위도 순서", () => {
    expect(toWktPoint({ lat: 13.5, lng: 144.8 })).toBe("SRID=4326;POINT(144.8 13.5)");
  });

  it("코드는 대문자로 정규화", () => {
    expect(parseCode(" test-stop-1 ")).toEqual({ ok: true, value: "TEST-STOP-1" });
    expect(parseCode("한글").ok).toBe(false);
  });

  it("검증됨으로 바꿀 때 근거 필수", () => {
    expect(parseVerificationChange("FIELD_VERIFIED", "").ok).toBe(false);
    expect(parseVerificationChange("FIELD_VERIFIED", "2027-01-05 현장 확인").ok).toBe(true);
    expect(parseVerificationChange("OUTDATED", "").ok).toBe(true);
    expect(parseVerificationChange("BOGUS", "x").ok).toBe(false);
  });
});
