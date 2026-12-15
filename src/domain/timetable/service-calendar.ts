/**
 * 운행일 판정 (설계 6.3, GTFS calendar / calendar_dates)
 * 판정 순서
 *  1. calendar_exception이 있으면 그 값 (1=운행 추가, 2=운행 제외)
 *  2. 없으면 요일 값과 start_date~end_date
 *  3. 시간표 버전이 PUBLISHED이고 유효 기간 안
 *  4. 해당 시각에 겹치는 운행 중단 조건이 없을 것
 */
import { addDays, assertServiceDate, weekdayOf, type ServiceDate } from "../time/guam-time";

export interface ServiceCalendar {
  monday: boolean;
  tuesday: boolean;
  wednesday: boolean;
  thursday: boolean;
  friday: boolean;
  saturday: boolean;
  sunday: boolean;
  startDate: ServiceDate;
  endDate: ServiceDate;
}

export interface CalendarException {
  serviceDate: ServiceDate;
  /** 1 = 운행 추가, 2 = 운행 제외 */
  exceptionType: 1 | 2;
}

export interface TimetableVersionWindow {
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  validFrom: ServiceDate;
  validTo: ServiceDate | null;
}

export interface SuspensionWindow {
  /** ISO 시각 */
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

const WEEKDAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

/** 1~2단계: 해당 날짜가 캘린더상 운행일인가 */
export function isCalendarActive(
  calendar: ServiceCalendar,
  exceptions: readonly CalendarException[],
  date: ServiceDate,
): boolean {
  assertServiceDate(date);
  const exception = exceptions.find((e) => e.serviceDate === date);
  if (exception) return exception.exceptionType === 1;
  // YYYY-MM-DD는 문자열 비교로 날짜 순서가 보장된다.
  if (date < calendar.startDate || date > calendar.endDate) return false;
  return calendar[WEEKDAY_KEYS[weekdayOf(date)]];
}

/** 3단계: 시간표 버전이 해당 날짜에 유효한가 */
export function isVersionValidOn(version: TimetableVersionWindow, date: ServiceDate): boolean {
  assertServiceDate(date);
  if (version.status !== "PUBLISHED") return false;
  if (date < version.validFrom) return false;
  return version.validTo === null || date <= version.validTo;
}

/** 4단계: 특정 시각이 운행 중단 기간에 걸리는가 */
export function isSuspendedAt(suspensions: readonly SuspensionWindow[], instant: Date): boolean {
  const t = instant.getTime();
  return suspensions.some(
    (s) => s.effectiveFrom.getTime() <= t && (s.effectiveTo === null || t < s.effectiveTo.getTime()),
  );
}

/** 1~3단계 종합 */
export function runsOn(
  calendar: ServiceCalendar,
  exceptions: readonly CalendarException[],
  version: TimetableVersionWindow,
  date: ServiceDate,
): boolean {
  return isVersionValidOn(version, date) && isCalendarActive(calendar, exceptions, date);
}

/**
 * 기간 안에 운행일이 하루라도 있는가 (게시 전 검사용)
 * to가 없으면 from부터 1년만 본다.
 */
export function hasServiceDayBetween(
  calendar: ServiceCalendar,
  exceptions: readonly CalendarException[],
  from: ServiceDate,
  to: ServiceDate | null,
): boolean {
  assertServiceDate(from);
  const last = to ?? addDays(from, 365);
  for (let d = from, i = 0; d <= last && i <= 400; d = addDays(d, 1), i++) {
    if (isCalendarActive(calendar, exceptions, d)) return true;
  }
  return false;
}
