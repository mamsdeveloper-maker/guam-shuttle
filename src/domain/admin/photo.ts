/** 사진 관리 규칙 (설계 3.3) — 순수 함수 */

export type PhotoType = "BOARDING" | "ALIGHTING" | "LANDMARK";
export type PointType = "BOARDING" | "ALIGHTING" | "BOTH";

export const PHOTO_MAX_EDGE = 1600;
export const PHOTO_MAX_INPUT_BYTES = 20 * 1024 * 1024;

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** 객체 경로: {dataset}/{stop_point_id}/{uuid}.jpg */
export function buildPhotoKey(dataset: "PROD" | "TEST", pointId: string, fileId: string): string {
  return `${dataset}/${pointId}/${fileId}.jpg`;
}

/** 서버에서 클라이언트가 보낸 경로가 이 지점·데이터 구분의 것인지 확인 */
export function isPhotoKeyFor(key: string, dataset: "PROD" | "TEST", pointId: string): boolean {
  return new RegExp(`^${dataset}/${pointId}/${UUID}\\.jpg$`).test(key);
}

/** 지점 유형에 맞는 사진 유형 (DB 트리거와 같은 규칙) */
export function allowedPhotoTypes(pointType: PointType): PhotoType[] {
  if (pointType === "BOARDING") return ["BOARDING", "LANDMARK"];
  if (pointType === "ALIGHTING") return ["ALIGHTING", "LANDMARK"];
  return ["BOARDING", "ALIGHTING", "LANDMARK"];
}

/** 긴 변이 max를 넘지 않게 비율 유지 축소 (확대하지 않음) */
export function fitWithin(width: number, height: number, max = PHOTO_MAX_EDGE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
