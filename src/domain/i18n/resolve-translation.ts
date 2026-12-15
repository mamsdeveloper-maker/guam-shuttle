/**
 * 콘텐츠 번역 조회와 대체 언어 (설계 5.2, 결정 E1)
 * 요청 언어 → locale.fallback_code 체인 → 원본(한국어) 컬럼
 */
import { isTranslationUsable, type TranslationStatus } from "../verification/visibility";

export interface LocaleRow {
  code: string;
  fallbackCode: string | null;
}

export interface TranslationRow {
  localeCode: string;
  value: string;
  status: TranslationStatus;
  /** 번역 이후 원문이 바뀌었는가 (source_hash 불일치). 바뀐 번역은 검수되지 않은 것으로 다룬다. */
  stale?: boolean;
}

export interface ResolvedText {
  value: string;
  locale: string;
  /** 요청 언어가 아닌 다른 언어로 대체되었는가 */
  fallback: boolean;
  /** 검수되지 않은 번역인가 (화면에 "미확인 번역" 표시) */
  unreviewed: boolean;
}

/** 요청 언어부터 대체 체인을 순서대로 반환. 순환 참조는 끊는다. */
export function fallbackChain(locales: readonly LocaleRow[], requested: string): string[] {
  const byCode = new Map(locales.map((l) => [l.code, l]));
  const chain: string[] = [];
  let current: string | null = requested;
  while (current && byCode.has(current) && !chain.includes(current)) {
    chain.push(current);
    current = byCode.get(current)!.fallbackCode;
  }
  return chain;
}

export function resolveText(params: {
  original: string;
  originalLocale: string;
  requested: string;
  locales: readonly LocaleRow[];
  translations: readonly TranslationRow[];
  isProperNoun?: boolean;
}): ResolvedText {
  const { original, originalLocale, requested, locales, translations, isProperNoun = false } = params;

  for (const code of fallbackChain(locales, requested)) {
    if (code === originalLocale) {
      return { value: original, locale: code, fallback: code !== requested, unreviewed: false };
    }
    const t = translations.find((row) => row.localeCode === code);
    const status: TranslationStatus | undefined = t?.stale ? "DRAFT" : t?.status;
    if (t && status && t.value.trim() !== "" && isTranslationUsable(status, isProperNoun)) {
      return { value: t.value, locale: code, fallback: code !== requested, unreviewed: status !== "REVIEWED" };
    }
  }
  return { value: original, locale: originalLocale, fallback: requested !== originalLocale, unreviewed: false };
}
