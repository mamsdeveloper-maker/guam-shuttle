/**
 * 번역 대상 필드 목록 (설계 5.1) — translation.entity_type / field_name 의 허용값
 * properNoun: 고유명사. 검수(REVIEWED)된 번역만 노출하고, 영어 번역은 "공개 전 필수"로 표시한다 (설계 5.2, 5.4).
 */
export interface TranslatableField {
  name: string;
  label: string;
  properNoun?: boolean;
  multiline?: boolean;
}

export interface TranslatableEntity {
  type: string;
  label: string;
  /** 목록에 보일 식별용 컬럼 */
  labelColumn: string;
  fields: TranslatableField[];
}

export const TRANSLATABLE: readonly TranslatableEntity[] = [
  { type: "shuttle", label: "셔틀", labelColumn: "code", fields: [{ name: "name", label: "이름", properNoun: true }] },
  { type: "route", label: "노선", labelColumn: "code", fields: [{ name: "name", label: "이름", properNoun: true }, { name: "description", label: "설명", multiline: true }] },
  { type: "route_direction", label: "노선 방향", labelColumn: "name", fields: [{ name: "name", label: "방향 이름" }, { name: "headsign", label: "행선지 표시", properNoun: true }] },
  { type: "stop", label: "정류장", labelColumn: "code", fields: [{ name: "name", label: "이름", properNoun: true }, { name: "location_description", label: "위치 설명", multiline: true }] },
  { type: "stop_point", label: "승하차 지점", labelColumn: "id", fields: [{ name: "description", label: "지점 설명", multiline: true }, { name: "landmark_description", label: "주변 랜드마크", multiline: true }] },
  { type: "photo", label: "사진", labelColumn: "id", fields: [{ name: "description", label: "사진 설명", multiline: true }, { name: "direction_description", label: "찍은 방향", multiline: true }] },
  { type: "source", label: "출처", labelColumn: "name", fields: [{ name: "name", label: "출처 이름" }] },
  { type: "notice", label: "공지", labelColumn: "title", fields: [{ name: "title", label: "제목" }, { name: "content", label: "내용", multiline: true }] },
];

export function findTranslatable(type: string, field?: string): { entity: TranslatableEntity; field?: TranslatableField } | null {
  const entity = TRANSLATABLE.find((e) => e.type === type);
  if (!entity) return null;
  if (field === undefined) return { entity };
  const f = entity.fields.find((x) => x.name === field);
  return f ? { entity, field: f } : null;
}

/**
 * 원문 지문 (FNV-1a 32bit, 16진수). 번역 저장 시 원문 지문을 함께 저장하고,
 * 원문이 바뀌어 지문이 달라지면 "원문 변경됨 → 재검수 필요"로 표시한다.
 * 보안 용도가 아니라 변경 감지용이다.
 */
export function sourceHash(text: string): string {
  let h = 0x811c9dc5;
  for (const ch of text.normalize("NFC")) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export type TranslationState = "MISSING" | "STALE" | "MACHINE" | "DRAFT" | "REVIEWED";

export function translationState(
  original: string | null,
  translation: { value: string; status: "MACHINE" | "DRAFT" | "REVIEWED"; sourceHash: string | null } | null,
): TranslationState | null {
  if (!original || !original.trim()) return null; // 원문이 없으면 번역 대상 아님
  if (!translation) return "MISSING";
  if (translation.sourceHash !== sourceHash(original)) return "STALE";
  return translation.status;
}
