import { describe, expect, it } from "vitest";
import { negotiateLocale } from "./config";

describe("negotiateLocale", () => {
  it("우선순위가 높은 지원 언어를 고른다", () => {
    expect(negotiateLocale("ja-JP,ja;q=0.9,en;q=0.8")).toBe("ja");
    expect(negotiateLocale("fr-FR,en-US;q=0.8,ko;q=0.5")).toBe("en");
    expect(negotiateLocale("en;q=0.3,ko;q=0.9")).toBe("ko");
  });
  it("지원 언어가 없거나 헤더가 없으면 한국어", () => {
    expect(negotiateLocale("fr,de")).toBe("ko");
    expect(negotiateLocale(null)).toBe("ko");
  });
});
