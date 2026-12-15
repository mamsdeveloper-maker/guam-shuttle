export type Pt = [number, number];

export interface Schematic {
  width: number;
  /** 정류장 원을 작게 그림 (번호 없이 이름만 쓰는 전체 경로 지도) */
  compact?: boolean;
  height: number;
  /** 위쪽으로 늘린 영역 (음수 y). 기본 0 */
  minY?: number;
  /** 바다 영역 SVG path */
  sea: string;
  /** 배경 도로 SVG path */
  roads: string[];
  /** 정류장 코드 → 도식 위치와 공식 정류장 번호 */
  stops: Record<string, { x: number; y: number; label: string; anchor: "left" | "right" | "above" | "below"; labelAt?: Pt; /** 같은 장소의 다른 정류장과 겹쳐 이름을 한 번만 쓸 때 */ hideLabel?: boolean }>;
  /** "출발정류장코드>도착정류장코드" → 실제 주행 경로 */
  segments: Record<string, Pt[]>;
  /** 막차 전용 구간 (보라색으로 그림) */
  lastBusSegments?: string[];
  /** 요일별로 경로가 다를 때 (예: 일요일 도로 통제). 해당 요일엔 segments를 통째로 바꾼다 */
  variants?: { weekdays: number[]; segments: Record<string, Pt[]>; lastBusSegments?: string[]; detour?: boolean }[];
}
