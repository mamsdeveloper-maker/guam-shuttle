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

/**
 * 대기 화면: 괌을 상징하는 라떼스톤(고대 차모로 석주)과 야자수, 바다 위를 달리는 셔틀.
 * 서버 컴포넌트에서도 쓰이므로 문구는 html lang 에 맞춰 CSS(:lang)로 고른다.
 */
export function PageLoading() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col items-center gap-3 rounded-xl bg-white py-8 shadow-sm ring-1 ring-slate-200">
      <svg viewBox="0 0 240 130" width="240" height="130" aria-hidden className="max-w-full">
        <rect width="240" height="130" rx="12" fill="#e0f2fe" />
        <circle cx="200" cy="26" r="14" fill="#fde68a" />
        {/* 바다 */}
        <rect y="84" width="240" height="46" fill="#38bdf8" opacity="0.35" />
        <path className="loading-wave" d="M-20 92 q10-6 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" fill="none" stroke="#0ea5e9" strokeWidth="2" />
        {/* 섬(모래) */}
        <path d="M0 108 Q60 86 120 98 T240 96 V130 H0Z" fill="#fcd9a0" />
        {/* 야자수 */}
        <g className="loading-palm" style={{ transformOrigin: "52px 100px" }}>
          <path d="M52 100 Q55 78 50 54" fill="none" stroke="#92400e" strokeWidth="5" strokeLinecap="round" />
          <g fill="#16a34a">
            <path d="M50 54 Q30 44 16 54 Q34 50 50 58Z" />
            <path d="M50 54 Q42 34 26 32 Q40 40 50 58Z" />
            <path d="M50 54 Q58 34 76 34 Q60 42 50 58Z" />
            <path d="M50 54 Q70 44 84 56 Q66 52 50 58Z" />
          </g>
          <circle cx="48" cy="60" r="3" fill="#92400e" />
          <circle cx="54" cy="61" r="3" fill="#92400e" />
        </g>
        {/* 라떼스톤: 기둥(하기) 위에 반구 모양 머릿돌(타사) */}
        <g fill="#a8a29e" stroke="#78716c" strokeWidth="1.5">
          <path d="M150 106 L153 70 H169 L172 106Z" />
          <path d="M146 70 Q161 52 176 70Z" fill="#78716c" />
          <path d="M184 106 L187 76 H201 L204 106Z" />
          <path d="M180 76 Q194 60 208 76Z" fill="#78716c" />
        </g>
        {/* 달리는 셔틀 */}
        <g className="loading-bus">
          <text y="118" fontSize="26">🚌</text>
        </g>
      </svg>
      <p className="text-sm text-slate-500">
        <span className="ld-t ld-ko">잠시만 기다려 주세요…</span>
        <span className="ld-t ld-en">Just a moment…</span>
        <span className="ld-t ld-ja">少々お待ちください…</span>
      </p>
    </div>
  );
}
