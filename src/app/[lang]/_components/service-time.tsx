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
 * 대기 화면: 괌 해변 풍경 일러스트. 바람에 흔들리는 야자수, 파도 위를 가로지르는 전통 배(프로아),
 * 멀리 보이는 절벽과 갈매기를 직접 그렸다. 문구는 html lang 에 맞춰 CSS(:lang)로 고른다.
 */
export function PageLoading() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col items-center gap-3 rounded-xl bg-white py-8 shadow-sm ring-1 ring-slate-200">
      <svg viewBox="0 0 240 150" width="280" height="175" aria-hidden className="max-w-full overflow-hidden rounded-2xl">
        <defs>
          <linearGradient id="ld-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8fd3f0" />
            <stop offset="1" stopColor="#f3fbfd" />
          </linearGradient>
          <linearGradient id="ld-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#35a0d6" />
            <stop offset="1" stopColor="#1d62a8" />
          </linearGradient>
          <radialGradient id="ld-sun" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fff6c2" />
            <stop offset="0.45" stopColor="#ffe27a" />
            <stop offset="1" stopColor="#ffe27a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="240" height="150" fill="url(#ld-sky)" />
        <circle cx="188" cy="34" r="30" fill="url(#ld-sun)" />
        <circle cx="188" cy="34" r="11" fill="#ffe27a" />
        {/* 구름 */}
        <g fill="#fff" opacity="0.9">
          <g className="loading-cloud"><ellipse cx="60" cy="30" rx="18" ry="5" /><ellipse cx="72" cy="26" rx="11" ry="5" /></g>
          <g className="loading-cloud loading-cloud-2"><ellipse cx="140" cy="52" rx="14" ry="4" /><ellipse cx="149" cy="48.5" rx="8" ry="4" /></g>
        </g>
        {/* 갈매기 */}
        <g className="loading-bird" fill="none" stroke="#475569" strokeWidth="1.3" strokeLinecap="round">
          <path d="M104 40 q4-5 8 0 q4-5 8 0" />
          <path d="M124 52 q3-4 6 0 q3-4 6 0" />
        </g>
        {/* 멀리 보이는 절벽과 섬 */}
        <path d="M0 84 V64 Q10 58 20 56 L34 46 L44 48 L52 62 Q62 66 70 74 L76 84Z" fill="#4b8a73" />
        <path d="M34 46 L44 48 L52 62 L40 60Z" fill="#6fae8f" />
        <path d="M150 84 Q172 72 196 78 Q212 76 232 84Z" fill="#7bb899" opacity="0.8" />
        {/* 바다 */}
        <rect y="82" width="240" height="68" fill="url(#ld-sea)" />
        <g fill="none" strokeLinecap="round">
          <path className="loading-wave" d="M-40 94 q10-5 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" stroke="#bfe7fa" strokeWidth="1.6" opacity="0.75" />
          <path className="loading-wave loading-wave-2" d="M-40 108 q12-6 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0" stroke="#8fd0f0" strokeWidth="1.6" opacity="0.6" />
          <path className="loading-wave" d="M-40 124 q14-7 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0" stroke="#6bb9e6" strokeWidth="1.8" opacity="0.5" />
        </g>
        {/* 전통 배(프로아): 파도 위를 가로질러 항해 */}
        <g className="loading-proa">
          <g className="loading-bob">
            <path d="M10 -4 L10 -34 L34 -6Z" fill="#fff7e6" stroke="#d9b877" strokeWidth="1" strokeLinejoin="round" />
            <path d="M10 -34 L10 -2" stroke="#7c4a1e" strokeWidth="1.6" />
            <path d="M-2 0 Q18 8 40 0 L37 -5 H1Z" fill="#8a5424" stroke="#5a3513" strokeWidth="0.8" />
            {/* 균형 장치(아웃리거) */}
            <path d="M6 -2 L-6 6 M26 -2 L16 7" stroke="#7c4a1e" strokeWidth="1.3" />
            <path d="M-14 7 Q5 11 24 7 Q5 4 -14 7Z" fill="#a8672f" stroke="#5a3513" strokeWidth="0.7" />
          </g>
        </g>
        {/* 해변과 야자수 */}
        <path d="M150 150 Q168 112 214 104 Q232 102 240 106 V150Z" fill="#f4dca4" />
        <path d="M168 150 Q186 124 222 116 Q234 114 240 116 V150Z" fill="#ecc98a" opacity="0.7" />
        <g className="loading-palm" style={{ transformOrigin: "200px 112px" }}>
          <path d="M200 112 Q206 88 196 62" fill="none" stroke="#7c4a1e" strokeWidth="4" strokeLinecap="round" />
          <g fill="#2e8b3e" stroke="#1f6b2e" strokeWidth="0.5">
            <path d="M196 62 Q182 52 168 58 Q184 56 197 66Z" />
            <path d="M196 62 Q186 44 170 42 Q186 48 196 66Z" />
            <path d="M196 62 Q198 44 190 34 Q200 46 198 66Z" />
            <path d="M196 62 Q208 46 222 46 Q208 52 197 66Z" />
            <path d="M196 62 Q214 56 226 64 Q212 62 197 67Z" />
          </g>
          <circle cx="193" cy="67" r="2.6" fill="#6b3f17" />
          <circle cx="199" cy="68" r="2.6" fill="#6b3f17" />
        </g>
        <g className="loading-palm loading-palm-2" style={{ transformOrigin: "224px 118px" }}>
          <path d="M224 118 Q228 104 222 90" fill="none" stroke="#7c4a1e" strokeWidth="3" strokeLinecap="round" />
          <g fill="#3a9b4a">
            <path d="M222 90 Q212 84 203 89 Q214 86 223 93Z" />
            <path d="M222 90 Q216 78 206 77 Q216 82 222 93Z" />
            <path d="M222 90 Q230 78 238 80 Q230 85 223 93Z" />
            <path d="M222 90 Q234 88 240 94 Q232 92 223 94Z" />
          </g>
        </g>
      </svg>
      <p className="text-sm text-slate-500">
        <span className="ld-t ld-ko">Håfa Adai! 잠시만 기다려 주세요…</span>
        <span className="ld-t ld-en">Håfa Adai! Just a moment…</span>
        <span className="ld-t ld-ja">Håfa Adai! 少々お待ちください…</span>
      </p>
    </div>
  );
}
