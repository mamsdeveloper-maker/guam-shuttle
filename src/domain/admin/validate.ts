/**
 * 관리자 입력 검증 (서버 액션에서 사용)
 */

/** 괌 섬 주변 범위. 범위를 벗어난 좌표는 입력 실수로 본다. */
export const GUAM_BOUNDS = { minLat: 13.2, maxLat: 13.7, minLng: 144.55, maxLng: 145.05 } as const;

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseCoordinate(latText: unknown, lngText: unknown): ParseResult<{ lat: number; lng: number }> {
  const lat = Number(String(latText ?? "").trim());
  const lng = Number(String(lngText ?? "").trim());
  if (String(latText ?? "").trim() === "" || String(lngText ?? "").trim() === "" || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { ok: false, error: "위도·경도를 숫자로 입력하세요." };
  }
  if (lat < GUAM_BOUNDS.minLat || lat > GUAM_BOUNDS.maxLat || lng < GUAM_BOUNDS.minLng || lng > GUAM_BOUNDS.maxLng) {
    return { ok: false, error: "괌 범위를 벗어난 좌표입니다. 위도·경도 순서를 확인하세요." };
  }
  return { ok: true, value: { lat, lng } };
}

/** PostGIS geography 입력값 (경도, 위도 순서) */
export function toWktPoint({ lat, lng }: { lat: number; lng: number }): string {
  return `SRID=4326;POINT(${lng} ${lat})`;
}

/** 관리용 코드: 영문 대문자·숫자·하이픈 */
export function parseCode(value: unknown): ParseResult<string> {
  const code = String(value ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{0,39}$/.test(code)) {
    return { ok: false, error: "코드는 영문·숫자·하이픈 40자 이내로 입력하세요." };
  }
  return { ok: true, value: code };
}

export function parseRequiredText(value: unknown, label: string, max = 200): ParseResult<string> {
  const text = String(value ?? "").trim();
  if (!text) return { ok: false, error: `${label}을(를) 입력하세요.` };
  if (text.length > max) return { ok: false, error: `${label}은(는) ${max}자 이내로 입력하세요.` };
  return { ok: true, value: text };
}

export function optionalText(value: unknown, max = 1000): string | null {
  const text = String(value ?? "").trim();
  return text ? text.slice(0, max) : null;
}

export const VERIFICATION_STATUSES = ["UNVERIFIED", "SOURCE_CHECKED", "FIELD_VERIFIED", "OUTDATED", "REJECTED"] as const;
export type VerificationStatusInput = (typeof VERIFICATION_STATUSES)[number];

/** 검증 상태 변경: 확정 상태로 바꿀 때는 근거 메모 필수 (설계 12.1) */
export function parseVerificationChange(status: unknown, note: unknown): ParseResult<{ status: VerificationStatusInput; note: string | null }> {
  const s = String(status ?? "");
  if (!(VERIFICATION_STATUSES as readonly string[]).includes(s)) return { ok: false, error: "검증 상태가 올바르지 않습니다." };
  const memo = optionalText(note, 500);
  if ((s === "SOURCE_CHECKED" || s === "FIELD_VERIFIED") && !memo) {
    return { ok: false, error: "검증됨으로 바꿀 때는 근거(출처 또는 현장 확인 내용)를 입력하세요." };
  }
  return { ok: true, value: { status: s as VerificationStatusInput, note: memo } };
}
