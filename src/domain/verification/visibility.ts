/**
 * 미검증 데이터 노출 정책 (설계 1.2, 결정 E6 항목별 혼합)
 * DB RLS가 1차로 걸러내고, 화면은 이 함수로 표시 방식을 정한다.
 */

export type VerificationStatus = "UNVERIFIED" | "SOURCE_CHECKED" | "FIELD_VERIFIED" | "OUTDATED" | "REJECTED";

export type VisibilityKind =
  | "timetable" // trip, stop_time, timetable_version
  | "transfer" // transfer_connection
  | "condition" // shuttle_condition
  | "stop" // stop, stop_point, place_entrance
  | "photo";

export type DisplayMode = "CONFIRMED" | "UNVERIFIED_BADGE" | "HIDDEN";

const CONFIRMED: ReadonlySet<VerificationStatus> = new Set(["SOURCE_CHECKED", "FIELD_VERIFIED"]);

export function displayModeFor(kind: VisibilityKind, status: VerificationStatus): DisplayMode {
  if (status === "REJECTED") return "HIDDEN";

  if (kind === "transfer") {
    // 환승은 현장 검증된 연결만 추천
    return status === "FIELD_VERIFIED" ? "CONFIRMED" : "HIDDEN";
  }
  if (CONFIRMED.has(status)) return "CONFIRMED";

  switch (kind) {
    case "timetable":
    case "condition":
      return "HIDDEN";
    case "stop":
    case "photo":
      return "UNVERIFIED_BADGE";
  }
}

export type TranslationStatus = "MACHINE" | "DRAFT" | "REVIEWED";

/** 정류장명 등 고유명사는 REVIEWED 번역만 노출 (설계 5.2) */
export function isTranslationUsable(status: TranslationStatus, isProperNoun: boolean): boolean {
  return isProperNoun ? status === "REVIEWED" : true;
}
