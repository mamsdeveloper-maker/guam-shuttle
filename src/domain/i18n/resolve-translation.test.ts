import { describe, expect, it } from "vitest";
import { fallbackChain, resolveText, type LocaleRow } from "./resolve-translation";
import { displayModeFor } from "../verification/visibility";

const locales: LocaleRow[] = [
  { code: "ko", fallbackCode: null },
  { code: "en", fallbackCode: "ko" },
  { code: "ja", fallbackCode: "en" },
];

describe("fallbackChain", () => {
  it("ja → en → ko, en → ko", () => {
    expect(fallbackChain(locales, "ja")).toEqual(["ja", "en", "ko"]);
    expect(fallbackChain(locales, "en")).toEqual(["en", "ko"]);
  });
  it("순환 참조를 끊는다", () => {
    expect(fallbackChain([{ code: "a", fallbackCode: "b" }, { code: "b", fallbackCode: "a" }], "a")).toEqual(["a", "b"]);
  });
});

describe("resolveText", () => {
  const original = "테스트 정류장";

  it("요청 언어 번역을 우선한다", () => {
    const r = resolveText({ original, originalLocale: "ko", requested: "ja", locales,
      translations: [{ localeCode: "ja", value: "テスト停留所", status: "REVIEWED" }] });
    expect(r).toEqual({ value: "テスト停留所", locale: "ja", fallback: false, unreviewed: false });
  });

  it("일본어가 없으면 영어로 대체한다", () => {
    const r = resolveText({ original, originalLocale: "ko", requested: "ja", locales,
      translations: [{ localeCode: "en", value: "Test Stop", status: "DRAFT" }] });
    expect(r).toEqual({ value: "Test Stop", locale: "en", fallback: true, unreviewed: true });
  });

  it("고유명사는 검수된 번역만 쓰고, 없으면 원문", () => {
    const r = resolveText({ original, originalLocale: "ko", requested: "en", locales, isProperNoun: true,
      translations: [{ localeCode: "en", value: "Test Stop", status: "MACHINE" }] });
    expect(r).toEqual({ value: original, locale: "ko", fallback: true, unreviewed: false });
  });

  it("한국어 요청은 원문", () => {
    const r = resolveText({ original, originalLocale: "ko", requested: "ko", locales, translations: [] });
    expect(r.fallback).toBe(false);
    expect(r.value).toBe(original);
  });
});

describe("displayModeFor (E6)", () => {
  it("시간표·환승 미검증은 숨기고 지점·사진은 배지", () => {
    expect(displayModeFor("timetable", "UNVERIFIED")).toBe("HIDDEN");
    expect(displayModeFor("timetable", "SOURCE_CHECKED")).toBe("CONFIRMED");
    expect(displayModeFor("transfer", "SOURCE_CHECKED")).toBe("HIDDEN");
    expect(displayModeFor("transfer", "FIELD_VERIFIED")).toBe("CONFIRMED");
    expect(displayModeFor("stop", "UNVERIFIED")).toBe("UNVERIFIED_BADGE");
    expect(displayModeFor("photo", "OUTDATED")).toBe("UNVERIFIED_BADGE");
    expect(displayModeFor("photo", "REJECTED")).toBe("HIDDEN");
  });
});

describe("원문이 바뀐 번역 (stale)", () => {
  const locales = [{ code: "ko", fallbackCode: null }, { code: "en", fallbackCode: "ko" }];
  it("고유명사는 검수 완료였어도 쓰지 않고 원문으로", () => {
    const r = resolveText({ original: "새 이름", originalLocale: "ko", requested: "en", locales, isProperNoun: true,
      translations: [{ localeCode: "en", value: "Old Name", status: "REVIEWED", stale: true }] });
    expect(r).toMatchObject({ value: "새 이름", fallback: true });
  });
  it("일반 문장은 쓰되 미검수로 표시", () => {
    const r = resolveText({ original: "설명", originalLocale: "ko", requested: "en", locales,
      translations: [{ localeCode: "en", value: "Desc", status: "REVIEWED", stale: true }] });
    expect(r).toMatchObject({ value: "Desc", unreviewed: true });
  });
});
