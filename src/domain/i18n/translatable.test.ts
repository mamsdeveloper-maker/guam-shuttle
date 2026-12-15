import { describe, expect, it } from "vitest";
import { findTranslatable, sourceHash, translationState } from "./translatable";

describe("findTranslatable", () => {
  it("허용 필드만 찾는다", () => {
    expect(findTranslatable("stop", "name")?.field?.properNoun).toBe(true);
    expect(findTranslatable("stop", "code")).toBeNull();
    expect(findTranslatable("admin_user")).toBeNull();
  });
});

describe("sourceHash", () => {
  it("같은 글은 같고, 다른 글은 다르다", () => {
    expect(sourceHash("힐튼 호텔")).toBe(sourceHash("힐튼 호텔"));
    expect(sourceHash("힐튼 호텔")).not.toBe(sourceHash("힐튼 호텔 로비"));
    expect(sourceHash("a")).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe("translationState", () => {
  const h = sourceHash("원문");
  it("원문 없으면 대상 아님, 번역 없으면 MISSING", () => {
    expect(translationState(null, null)).toBeNull();
    expect(translationState("  ", null)).toBeNull();
    expect(translationState("원문", null)).toBe("MISSING");
  });
  it("원문이 바뀌면 STALE, 같으면 상태 그대로", () => {
    expect(translationState("바뀐 원문", { value: "x", status: "REVIEWED", sourceHash: h })).toBe("STALE");
    expect(translationState("원문", { value: "x", status: "REVIEWED", sourceHash: h })).toBe("REVIEWED");
    expect(translationState("원문", { value: "x", status: "DRAFT", sourceHash: null })).toBe("STALE");
  });
});
