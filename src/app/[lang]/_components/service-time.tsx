import { formatServiceMinutes } from "@/domain/time/guam-time";

/** 경과 분 → "08:20", 자정 넘김은 작은 "+1" 표시 */
export function ServiceTime({ minutes, nextDayLabel }: { minutes: number | null; nextDayLabel: string }) {
  if (minutes == null) return <span aria-hidden className="text-slate-300">—</span>;
  const { text, dayOffset } = formatServiceMinutes(minutes);
  return (
    <span className="tabular-nums">
      {text}
      {dayOffset > 0 && <sup title={nextDayLabel} className="ml-0.5 text-[10px] text-slate-500">+{dayOffset}</sup>}
    </span>
  );
}

export function UnverifiedBadge({ label }: { label: string }) {
  return <span className="shrink-0 rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{label}</span>;
}

export function PageLoading() {
  return <div aria-busy="true" className="h-40 animate-pulse rounded-xl bg-slate-200" />;
}
