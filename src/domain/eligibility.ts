export type EligibilityStatus = "active" | "upcoming" | "ended";

/** 혜택 적용 기간(양 끝 포함)과 기준일로 지금 상태를 정한다 (날짜는 YYYY-MM-DD) */
export function eligibilityStatus(from: string, to: string | null, today: string): EligibilityStatus {
  if (today < from) return "upcoming";
  if (to && today > to) return "ended";
  return "active";
}

/** 괌 쇼핑몰 셔틀의 JCB 카드 무료 승차 조건 */
export const JCB_CARD = "JCB_CARD";
