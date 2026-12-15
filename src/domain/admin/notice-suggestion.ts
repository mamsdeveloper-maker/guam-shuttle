import type { Locale } from "@/i18n/config";

/**
 * 변경 감지로 쌓인 "공지 제안"(notice_suggestion.changes)을 공지 초안(제목·내용·중요도)으로 바꾼다.
 * 한국어·영어·일본어 초안을 함께 만들어, 관리자가 원문을 고치지 않고 게시하면 번역도 같이 저장한다.
 */

export type SuggestionKind = "ROUTE_CHANGED" | "PERIOD_CHANGED" | "SCHEDULE_CHANGED" | "TIMETABLE_CHANGED" | "EXCEPTION" | "BENEFIT_CHANGED";
export type Severity = "INFO" | "WARNING" | "CRITICAL";

export interface RawChange {
  entity: string;
  action: string;
  at?: string;
  [key: string]: unknown;
}

export interface DraftNotice {
  title: string;
  content: string;
  severity: Severity;
}

export const KIND_LABELS: Record<SuggestionKind, string> = {
  ROUTE_CHANGED: "노선(정차) 변경",
  PERIOD_CHANGED: "운행·이용 기간 변경",
  SCHEDULE_CHANGED: "운행 요일 변경",
  TIMETABLE_CHANGED: "새 시간표 게시",
  EXCEPTION: "운휴·추가 운행",
  BENEFIT_CHANGED: "혜택(JCB 카드 등) 변경",
};

interface Words {
  title: Record<SuggestionKind, (shuttle: string) => string>;
  date: (iso: string) => string;
  noEnd: string;
  period: (from: string, to: string | null) => string;
  weekdays: string[];
  footer: Record<SuggestionKind, string>;
  route: {
    intro: string;
    added: (where: string, stop: string, seq: number) => string;
    removed: (where: string, stop: string) => string;
    moved: (where: string, stop: string, from: number, to: number) => string;
    boardingOff: (where: string, stop: string) => string;
    boardingOn: (where: string, stop: string) => string;
    alightingOff: (where: string, stop: string) => string;
    alightingOn: (where: string, stop: string) => string;
  };
  periodLine: (label: string, before: string, after: string) => string;
  calendarLabel: () => string;
  versionLabel: (name: string) => string;
  scheduleLine: (before: string, after: string) => string;
  timetable: (name: string, from: string) => string;
  exception: {
    off: (date: string, reason: string | null) => string;
    extra: (date: string, reason: string | null) => string;
    cancelled: (date: string) => string;
  };
  benefit: {
    jcb: string;
    started: (what: string, p: string) => string;
    changed: (what: string, before: string, after: string) => string;
    ended: (what: string) => string;
  };
}

const pad = (n: number) => String(n);
const parts = (iso: string) => iso.slice(0, 10).split("-").map(Number) as [number, number, number];
const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const WORDS: Record<Locale, Words> = {
  ko: {
    title: {
      ROUTE_CHANGED: (s) => `${s} 노선이 변경되었습니다`,
      PERIOD_CHANGED: (s) => `${s} 운행 기간이 변경되었습니다`,
      SCHEDULE_CHANGED: (s) => `${s} 운행 요일이 변경되었습니다`,
      TIMETABLE_CHANGED: (s) => `${s} 새 시간표 안내`,
      EXCEPTION: (s) => `${s} 운행 일정 안내`,
      BENEFIT_CHANGED: (s) => `${s} 이용 혜택이 변경되었습니다`,
    },
    date: (iso) => { const [y, m, d] = parts(iso); return `${y}년 ${pad(m)}월 ${pad(d)}일`; },
    noEnd: "종료일 없음",
    period: (from, to) => `${from} ~ ${to ?? "종료일 없음"}`,
    weekdays: ["일", "월", "화", "수", "목", "금", "토"],
    footer: {
      ROUTE_CHANGED: "탑승 전에 최신 정류장과 시간표를 확인해 주세요.",
      PERIOD_CHANGED: "이용 계획에 참고해 주세요.",
      SCHEDULE_CHANGED: "탑승 전에 운행 요일을 확인해 주세요.",
      TIMETABLE_CHANGED: "최신 시간표는 셔틀 페이지에서 확인할 수 있습니다.",
      EXCEPTION: "탑승 전에 운행 여부를 확인해 주세요.",
      BENEFIT_CHANGED: "탑승 전에 최신 이용 조건을 확인해 주세요.",
    },
    route: {
      intro: "다음과 같이 노선(정차)이 바뀌었습니다.",
      added: (w, s, n) => `· ${w}: ${s} 정차 추가 (${n}번째)`,
      removed: (w, s) => `· ${w}: ${s} 정차 제외`,
      moved: (w, s, a, b) => `· ${w}: ${s} 정차 순서 변경 (${a}번째 → ${b}번째)`,
      boardingOff: (w, s) => `· ${w}: ${s} 승차 불가로 변경`,
      boardingOn: (w, s) => `· ${w}: ${s} 승차 가능으로 변경`,
      alightingOff: (w, s) => `· ${w}: ${s} 하차 불가로 변경`,
      alightingOn: (w, s) => `· ${w}: ${s} 하차 가능으로 변경`,
    },
    periodLine: (l, b, a) => `· ${l}: ${b} → ${a}`,
    calendarLabel: () => "운행 기간",
    versionLabel: (n) => `시간표 적용 기간(${n})`,
    scheduleLine: (b, a) => `· 운행 요일: ${b} → ${a}`,
    timetable: (n, f) => `새 시간표(${n})가 ${f}부터 적용됩니다.`,
    exception: {
      off: (d, r) => `· ${d}: 운행하지 않습니다${r ? ` (${r})` : ""}`,
      extra: (d, r) => `· ${d}: 추가로 운행합니다${r ? ` (${r})` : ""}`,
      cancelled: (d) => `· ${d}: 예외가 취소되어 원래 시간표대로 운행합니다`,
    },
    benefit: {
      jcb: "JCB 카드 무료 탑승",
      started: (w, p) => `${w}이(가) 시작됩니다. (${p})`,
      changed: (w, b, a) => `${w} 이용 기간이 변경되었습니다: ${b} → ${a}`,
      ended: (w) => `${w}이(가) 종료되었습니다.`,
    },
  },
  en: {
    title: {
      ROUTE_CHANGED: (s) => `${s}: route has changed`,
      PERIOD_CHANGED: (s) => `${s}: service period has changed`,
      SCHEDULE_CHANGED: (s) => `${s}: operating days have changed`,
      TIMETABLE_CHANGED: (s) => `${s}: new timetable`,
      EXCEPTION: (s) => `${s}: service schedule notice`,
      BENEFIT_CHANGED: (s) => `${s}: benefit has changed`,
    },
    date: (iso) => { const [y, m, d] = parts(iso); return `${EN_MONTHS[m - 1]} ${d}, ${y}`; },
    noEnd: "no end date",
    period: (from, to) => `${from} – ${to ?? "no end date"}`,
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    footer: {
      ROUTE_CHANGED: "Please check the latest stops and timetable before you board.",
      PERIOD_CHANGED: "Please keep this in mind when planning.",
      SCHEDULE_CHANGED: "Please check the operating days before you board.",
      TIMETABLE_CHANGED: "The latest timetable is on the shuttle page.",
      EXCEPTION: "Please check whether the shuttle runs before you board.",
      BENEFIT_CHANGED: "Please check the latest terms before you board.",
    },
    route: {
      intro: "The route (stops) has changed as follows.",
      added: (w, s, n) => `· ${w}: ${s} added as stop #${n}`,
      removed: (w, s) => `· ${w}: ${s} is no longer a stop`,
      moved: (w, s, a, b) => `· ${w}: ${s} moved from stop #${a} to #${b}`,
      boardingOff: (w, s) => `· ${w}: boarding at ${s} is no longer allowed`,
      boardingOn: (w, s) => `· ${w}: boarding at ${s} is now allowed`,
      alightingOff: (w, s) => `· ${w}: getting off at ${s} is no longer allowed`,
      alightingOn: (w, s) => `· ${w}: getting off at ${s} is now allowed`,
    },
    periodLine: (l, b, a) => `· ${l}: ${b} → ${a}`,
    calendarLabel: () => "Service period",
    versionLabel: (n) => `Timetable validity (${n})`,
    scheduleLine: (b, a) => `· Operating days: ${b} → ${a}`,
    timetable: (n, f) => `A new timetable (${n}) applies from ${f}.`,
    exception: {
      off: (d, r) => `· ${d}: no service${r ? ` (${r})` : ""}`,
      extra: (d, r) => `· ${d}: extra service${r ? ` (${r})` : ""}`,
      cancelled: (d) => `· ${d}: exception cancelled; the regular timetable applies`,
    },
    benefit: {
      jcb: "Free rides with a JCB card",
      started: (w, p) => `${w} starts. (${p})`,
      changed: (w, b, a) => `${w}: period changed from ${b} to ${a}`,
      ended: (w) => `${w} has ended.`,
    },
  },
  ja: {
    title: {
      ROUTE_CHANGED: (s) => `${s}:ルートが変更されました`,
      PERIOD_CHANGED: (s) => `${s}:運行期間が変更されました`,
      SCHEDULE_CHANGED: (s) => `${s}:運行曜日が変更されました`,
      TIMETABLE_CHANGED: (s) => `${s}:新しい時刻表のお知らせ`,
      EXCEPTION: (s) => `${s}:運行予定のお知らせ`,
      BENEFIT_CHANGED: (s) => `${s}:特典が変更されました`,
    },
    date: (iso) => { const [y, m, d] = parts(iso); return `${y}年${m}月${d}日`; },
    noEnd: "終了日なし",
    period: (from, to) => `${from} ~ ${to ?? "終了日なし"}`,
    weekdays: ["日", "月", "火", "水", "木", "金", "土"],
    footer: {
      ROUTE_CHANGED: "乗車前に最新の停留所と時刻表をご確認ください。",
      PERIOD_CHANGED: "ご利用の計画の参考にしてください。",
      SCHEDULE_CHANGED: "乗車前に運行曜日をご確認ください。",
      TIMETABLE_CHANGED: "最新の時刻表はシャトルのページでご確認いただけます。",
      EXCEPTION: "乗車前に運行の有無をご確認ください。",
      BENEFIT_CHANGED: "乗車前に最新の利用条件をご確認ください。",
    },
    route: {
      intro: "ルート(停留所)が次のように変わりました。",
      added: (w, s, n) => `· ${w}: ${s} を${n}番目の停留所として追加`,
      removed: (w, s) => `· ${w}: ${s} は停車しなくなります`,
      moved: (w, s, a, b) => `· ${w}: ${s} の停車順が${a}番目から${b}番目に変更`,
      boardingOff: (w, s) => `· ${w}: ${s} での乗車はできなくなります`,
      boardingOn: (w, s) => `· ${w}: ${s} での乗車ができるようになります`,
      alightingOff: (w, s) => `· ${w}: ${s} での降車はできなくなります`,
      alightingOn: (w, s) => `· ${w}: ${s} での降車ができるようになります`,
    },
    periodLine: (l, b, a) => `· ${l}: ${b} → ${a}`,
    calendarLabel: () => "運行期間",
    versionLabel: (n) => `時刻表の適用期間(${n})`,
    scheduleLine: (b, a) => `· 運行曜日: ${b} → ${a}`,
    timetable: (n, f) => `新しい時刻表(${n})が${f}から適用されます。`,
    exception: {
      off: (d, r) => `· ${d}: 運休${r ? `(${r})` : ""}`,
      extra: (d, r) => `· ${d}: 臨時運行${r ? `(${r})` : ""}`,
      cancelled: (d) => `· ${d}: 例外が取り消され、通常の時刻表どおり運行します`,
    },
    benefit: {
      jcb: "JCBカードで無料乗車",
      started: (w, p) => `${w}が始まります。(${p})`,
      changed: (w, b, a) => `${w}の期間が変更されました: ${b} → ${a}`,
      ended: (w) => `${w}は終了しました。`,
    },
  },
};

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" ? v : null);

/** 한 정차의 변경 이력(여러 번 바뀌었어도)을 처음→마지막 상태로 합쳐 실제로 달라진 것만 남긴다 */
function netRouteChanges(changes: RawChange[]) {
  const byId = new Map<string, RawChange[]>();
  for (const c of changes) {
    if (c.entity !== "route_stop") continue;
    const key = str(c.id) ?? `${c.route}|${c.direction}|${c.stop}|${c.seq_from}|${c.seq_to}`;
    byId.set(key, [...(byId.get(key) ?? []), c]);
  }
  const out: { where: string; stop: string; kind: "added" | "removed" | "moved" | "boardingOff" | "boardingOn" | "alightingOff" | "alightingOn"; from?: number; to?: number }[] = [];
  for (const list of byId.values()) {
    const first = list[0];
    const last = list[list.length - 1];
    const existedBefore = first.action !== "INSERT";
    const existsAfter = last.action !== "DELETE";
    const where = [str(last.route), str(last.direction)].filter(Boolean).join(" · ");
    const stop = str(last.stop) ?? "";
    if (!existedBefore && !existsAfter) continue;
    if (!existedBefore) { out.push({ where, stop, kind: "added", to: num(last.seq_to) ?? 0 }); continue; }
    if (!existsAfter) { out.push({ where, stop, kind: "removed" }); continue; }
    const from = num(first.seq_from);
    const to = num(last.seq_to);
    if (from !== null && to !== null && from !== to) out.push({ where, stop, kind: "moved", from, to });
    const b0 = first.boarding_from;
    const b1 = last.boarding_to;
    if (typeof b0 === "boolean" && typeof b1 === "boolean" && b0 !== b1) out.push({ where, stop, kind: b1 ? "boardingOn" : "boardingOff" });
    const a0 = first.alighting_from;
    const a1 = last.alighting_to;
    if (typeof a0 === "boolean" && typeof a1 === "boolean" && a0 !== a1) out.push({ where, stop, kind: a1 ? "alightingOn" : "alightingOff" });
  }
  return out;
}

/** 제안에 담긴 변경으로 공지 초안을 만든다. 실제로 바뀐 것이 없으면(예: 되돌림) null */
export function draftNotice(kind: SuggestionKind, changes: RawChange[], shuttleName: string, locale: Locale): DraftNotice | null {
  const w = WORDS[locale];
  const d = (v: unknown) => { const s = str(v); return s ? w.date(s) : w.noEnd; };
  const lines: string[] = [];
  let severity: Severity = "INFO";

  if (kind === "ROUTE_CHANGED") {
    const net = netRouteChanges(changes);
    if (!net.length) return null;
    lines.push(w.route.intro);
    for (const n of net) {
      lines.push(n.kind === "added" ? w.route.added(n.where, n.stop, n.to ?? 0) : n.kind === "moved" ? w.route.moved(n.where, n.stop, n.from ?? 0, n.to ?? 0) : w.route[n.kind](n.where, n.stop));
    }
    severity = "WARNING";
  } else if (kind === "PERIOD_CHANGED") {
    // 같은 대상은 처음 값 → 마지막 값으로 합친다
    const byLabel = new Map<string, RawChange[]>();
    for (const c of changes) {
      // 같은 대상끼리 합치는 기준(내부 코드 포함). 사용자에게 보이는 문구에는 내부 코드를 쓰지 않는다
      const key = c.entity === "timetable_version" ? `v|${str(c.name)}` : `c|${str(c.calendar)}`;
      byLabel.set(key, [...(byLabel.get(key) ?? []), c]);
    }
    for (const list of byLabel.values()) {
      const first = list[0];
      const last = list[list.length - 1];
      const label = first.entity === "timetable_version" ? w.versionLabel(str(first.name) ?? "") : w.calendarLabel();
      const same = first.from_before === last.from && (first.to_before ?? null) === (last.to ?? null);
      if (same) continue;
      lines.push(w.periodLine(label, w.period(d(first.from_before), first.to_before ? d(first.to_before) : null), w.period(d(last.from), last.to ? d(last.to) : null)));
      if (typeof first.to_before === "string" && typeof last.to === "string" && last.to < first.to_before) severity = "WARNING";
    }
    if (!lines.length) return null;
  } else if (kind === "SCHEDULE_CHANGED") {
    const first = changes[0];
    const last = changes[changes.length - 1];
    const names = (v: unknown) => (Array.isArray(v) ? v.flatMap((on, i) => (on ? [w.weekdays[(i + 1) % 7]] : [])).join(", ") : "");
    // days 배열은 월~일 순서
    if (names(first.days_before) === names(last.days)) return null;
    lines.push(w.scheduleLine(names(first.days_before), names(last.days)));
    severity = "WARNING";
  } else if (kind === "TIMETABLE_CHANGED") {
    const last = changes[changes.length - 1];
    lines.push(w.timetable(str(last.name) ?? "", d(last.from)));
  } else if (kind === "EXCEPTION") {
    // 날짜별로 마지막 상태만 (추가했다가 지운 날짜는 제외)
    const byDate = new Map<string, RawChange[]>();
    for (const c of changes) byDate.set(String(c.date), [...(byDate.get(String(c.date)) ?? []), c]);
    for (const [date, list] of [...byDate].sort(([a], [b]) => a.localeCompare(b))) {
      const first = list[0];
      const last = list[list.length - 1];
      if (first.action === "INSERT" && last.action === "DELETE") continue;
      if (last.action === "DELETE") { lines.push(w.exception.cancelled(d(date))); continue; }
      const reason = str(last.reason);
      if (last.type === 2) { lines.push(w.exception.off(d(date), reason)); severity = "WARNING"; }
      else lines.push(w.exception.extra(d(date), reason));
    }
    if (!lines.length) return null;
  } else {
    const first = changes[0];
    const last = changes[changes.length - 1];
    const what = first.type === "JCB_CARD" ? w.benefit.jcb : String(first.type ?? "");
    if (last.action === "DELETE" && first.action !== "INSERT") { lines.push(w.benefit.ended(what)); severity = "WARNING"; }
    else if (first.action === "INSERT") lines.push(w.benefit.started(what, w.period(d(last.from), last.to ? d(last.to) : null)));
    else {
      const before = w.period(d(first.from_before), first.to_before ? d(first.to_before) : null);
      const after = w.period(d(last.from), last.to ? d(last.to) : null);
      if (before === after) return null;
      lines.push(w.benefit.changed(what, before, after));
      if (typeof first.to_before === "string" && typeof last.to === "string" && last.to < first.to_before) severity = "WARNING";
    }
  }
  if (!lines.length) return null;
  lines.push("", w.footer[kind]);
  return { title: w.title[kind](shuttleName), content: lines.join("\n"), severity };
}

/** 공지 초안을 모든 언어로 (key = 언어 코드) */
export function draftNoticeAll(kind: SuggestionKind, changes: RawChange[], shuttleName: string): Record<Locale, DraftNotice> | null {
  const ko = draftNotice(kind, changes, shuttleName, "ko");
  const en = draftNotice(kind, changes, shuttleName, "en");
  const ja = draftNotice(kind, changes, shuttleName, "ja");
  return ko && en && ja ? { ko, en, ja } : null;
}
