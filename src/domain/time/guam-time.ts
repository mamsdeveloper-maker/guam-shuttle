/**
 * 괌 현지 시간 처리 (설계 6.2, PRD NFR-011)
 * - 괌 표준시 ChST = UTC+10, 서머타임 없음. PRD 6.2의 "UTC-10"은 오기.
 * - 계산은 항상 IANA 이름 'Pacific/Guam'으로 하며 브라우저·서버 시간대에 의존하지 않는다.
 * - 시간표 시각은 "운행일 0시부터의 경과 분"으로 다룬다. 1440 이상은 자정 넘김.
 */

export const GUAM_TIME_ZONE = "Pacific/Guam";

/** YYYY-MM-DD 형식의 괌 현지 날짜 */
export type ServiceDate = string;

const SERVICE_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: GUAM_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function guamParts(instant: Date) {
  const parts: Record<string, string> = {};
  for (const p of partsFormatter.formatToParts(instant)) parts[p.type] = p.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** 해당 시각의 괌 UTC 오프셋(분). 현재 규칙상 항상 600. */
export function guamOffsetMinutes(instant: Date): number {
  const p = guamParts(instant);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncated = Math.floor(instant.getTime() / 1000) * 1000;
  return Math.round((asUtc - truncated) / 60000);
}

/** 시각 → 괌 현지 날짜와 그날 0시부터의 경과 분 */
export function toGuamLocal(instant: Date): { date: ServiceDate; minutes: number } {
  const p = guamParts(instant);
  const date = `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
  return { date, minutes: p.hour * 60 + p.minute };
}

export function assertServiceDate(value: string): asserts value is ServiceDate {
  if (!SERVICE_DATE_PATTERN.test(value)) throw new Error(`Invalid service date: ${value}`);
  const [y, m, d] = value.split("-").map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) {
    throw new Error(`Invalid service date: ${value}`);
  }
}

/** 운행일 + 경과 분 → 절대 시각. 자정 넘김(≥1440)은 다음 날로 넘어간다. */
export function serviceTimeToInstant(serviceDate: ServiceDate, minutes: number): Date {
  assertServiceDate(serviceDate);
  if (!Number.isInteger(minutes) || minutes < 0) throw new Error(`Invalid minutes: ${minutes}`);
  const [y, m, d] = serviceDate.split("-").map(Number);
  // 괌 현지 시각을 UTC로 가정한 값에서 실제 오프셋을 빼 보정한다.
  const naive = Date.UTC(y, m - 1, d, 0, minutes);
  const offset = guamOffsetMinutes(new Date(naive));
  return new Date(naive - offset * 60000);
}

/** 날짜에 일 수 더하기 (YYYY-MM-DD) */
export function addDays(serviceDate: ServiceDate, days: number): ServiceDate {
  assertServiceDate(serviceDate);
  const [y, m, d] = serviceDate.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
}

/** 0=일요일 … 6=토요일 */
export function weekdayOf(serviceDate: ServiceDate): number {
  assertServiceDate(serviceDate);
  const [y, m, d] = serviceDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * 경과 분을 화면용 시각으로. 자정 넘김은 dayOffset으로 구분한다.
 * 예: 1510 → { text: "01:10", dayOffset: 1 }
 */
export function formatServiceMinutes(minutes: number): { text: string; dayOffset: number } {
  if (!Number.isInteger(minutes) || minutes < 0) throw new Error(`Invalid minutes: ${minutes}`);
  const dayOffset = Math.floor(minutes / 1440);
  const within = minutes % 1440;
  return { text: `${pad2(Math.floor(within / 60))}:${pad2(within % 60)}`, dayOffset };
}

/** "HH:MM" 또는 "25:10" 형식 → 경과 분 */
export function parseServiceTime(text: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!match) throw new Error(`Invalid time: ${text}`);
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (m > 59 || h > 47) throw new Error(`Invalid time: ${text}`);
  return h * 60 + m;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** <input type="datetime-local"> 값(괌 현지 시각, "YYYY-MM-DDTHH:MM") → 절대 시각. 형식이 틀리면 null */
export function guamLocalInputToInstant(value: string): Date | null {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[2]);
  const m = Number(match[3]);
  if (h > 23 || m > 59) return null;
  try {
    return serviceTimeToInstant(match[1], h * 60 + m);
  } catch {
    return null;
  }
}

/** 절대 시각 → 괌 현지 "YYYY-MM-DD HH:MM" (화면 표시·입력 기본값용) */
export function formatGuamDateTime(instant: Date): string {
  const { date, minutes } = toGuamLocal(instant);
  return `${date} ${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
}
