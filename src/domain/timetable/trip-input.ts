/**
 * 운행편 입력 해석: 정차 순서대로 "HH:MM" 시각을 받아 stop_time 행으로 바꾼다.
 * - 빈 칸 = 이 운행편은 그 정류장에 서지 않음
 * - 자정을 넘기면 24:10처럼 입력 (GTFS 방식)
 * - 앞 정차보다 이른 시각이면 자정 넘김으로 오해하지 않도록 오류로 돌려준다
 */
import { parseServiceTime } from "../time/guam-time";

export interface TripTimeEntry {
  routeStopId: string;
  sequence: number;
  text: string;
}

export interface ParsedStopTime {
  routeStopId: string;
  minutes: number;
}

export type ParsedTrip =
  | { ok: true; value: { firstDepartureMin: number; stopTimes: ParsedStopTime[] } }
  | { ok: false; error: string };

export function parseTripTimes(entries: readonly TripTimeEntry[]): ParsedTrip {
  const ordered = [...entries].sort((a, b) => a.sequence - b.sequence);
  const stopTimes: ParsedStopTime[] = [];
  for (const e of ordered) {
    const text = e.text.trim();
    if (!text) continue;
    let minutes: number;
    try {
      minutes = parseServiceTime(text);
    } catch {
      return { ok: false, error: `${e.sequence}번 정차 시각 "${text}"를 읽을 수 없습니다. 07:30처럼 입력하세요.` };
    }
    const prev = stopTimes.at(-1);
    if (prev && minutes < prev.minutes) {
      return { ok: false, error: `${e.sequence}번 정차 시각이 앞 정차보다 이릅니다. 자정을 넘기면 24:10처럼 입력하세요.` };
    }
    stopTimes.push({ routeStopId: e.routeStopId, minutes });
  }
  if (stopTimes.length < 2) return { ok: false, error: "정차 시각을 두 곳 이상 입력하세요." };
  return { ok: true, value: { firstDepartureMin: stopTimes[0].minutes, stopTimes } };
}
