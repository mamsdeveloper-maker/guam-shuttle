/** 관리자 화면 표시용 라벨 */
export const PATTERN_LABELS = { ROUND_TRIP: "왕복", LOOP: "순환", ONE_WAY: "편도" } as const;
export const POINT_LABELS = { BOARDING: "승차", ALIGHTING: "하차", BOTH: "승하차" } as const;
export const TIMETABLE_STATUS_LABELS = { DRAFT: "작성 중", PUBLISHED: "게시됨", ARCHIVED: "보관" } as const;
export const DATA_LEVEL_LABELS = { A: "A · 출발·정류장별 시각 모두 확인", B: "B · 출발 시각·순서 확인, 구간 시간 산정", C: "C · 일부 운행 정보만 확인", D: "D · 공식 출처·유효성 미확인" } as const;
export const WEEKDAY_LABELS = { monday: "월", tuesday: "화", wednesday: "수", thursday: "목", friday: "금", saturday: "토", sunday: "일" } as const;
