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
 * 대기 화면: 바람에 흔들리는 괌 깃발(진한 파랑 바탕·빨간 테두리·가운데 뾰족한 타원 문장)과
 * 그 아래를 달리는 셔틀. 문장은 야자수·전통 배(프로아)·바다·GUAM 글자로 단순화해 직접 그렸다.
 * 서버 컴포넌트에서도 쓰이므로 문구는 html lang 에 맞춰 CSS(:lang)로 고른다.
 */
export function PageLoading() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col items-center gap-3 rounded-xl bg-white py-8 shadow-sm ring-1 ring-slate-200">
      <svg viewBox="0 0 240 150" width="260" height="162" aria-hidden className="max-w-full">
        <defs>
          {/* 깃발이 펄럭이는 효과: 잔물결 노이즈로 화소를 밀어 낸다 */}
          <filter id="ld-wave" x="-5%" y="-10%" width="110%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.008 0.03" numOctaves="1" seed="3" result="n">
              <animate attributeName="baseFrequency" dur="2.6s" values="0.006 0.022;0.011 0.034;0.006 0.022" repeatCount="indefinite" />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <linearGradient id="ld-shade" x1="0" x2="1">
            <stop offset="0" stopColor="#000" stopOpacity="0.18" />
            <stop offset="0.35" stopColor="#fff" stopOpacity="0.12" />
            <stop offset="0.7" stopColor="#000" stopOpacity="0.14" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.1" />
          </linearGradient>
          <clipPath id="ld-seal">
            <path d="M80 12 C108 28 112 40 112 50 C112 62 108 72 80 88 C52 72 48 62 48 50 C48 40 52 28 80 12Z" />
          </clipPath>
        </defs>
        <rect width="240" height="150" rx="12" fill="#eaf6fd" />
        <circle cx="214" cy="26" r="12" fill="#fde68a" />
        {/* 깃대 */}
        <rect x="72" y="14" width="3.5" height="112" rx="1.5" fill="#78716c" />
        <circle cx="73.7" cy="13" r="3.4" fill="#d6a43c" />
        {/* 깃발 (가로:세로 = 8:5) */}
        <g transform="translate(76 20) scale(0.75)" className="loading-flag" filter="url(#ld-wave)">
          <rect width="160" height="100" fill="#c8102e" />
          <rect x="5" y="5" width="150" height="90" fill="#1b3a8c" />
          <path d="M80 12 C108 28 112 40 112 50 C112 62 108 72 80 88 C52 72 48 62 48 50 C48 40 52 28 80 12Z" fill="#fff" />
          <g clipPath="url(#ld-seal)">
            <rect x="40" y="10" width="80" height="48" fill="#cfe9f7" />
            <rect x="40" y="54" width="80" height="40" fill="#2f7fc1" />
            <path d="M44 60 q4-3 8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0" fill="none" stroke="#8cc4ec" strokeWidth="1.2" />
            <path d="M44 68 q4-3 8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0" fill="none" stroke="#8cc4ec" strokeWidth="1.2" />
            {/* 모래사장과 야자수 */}
            <path d="M74 92 Q96 66 116 62 V94Z" fill="#f1d9a0" />
            <path d="M101 68 Q105 54 99 40" fill="none" stroke="#7c4a1e" strokeWidth="2.2" strokeLinecap="round" />
            <g fill="#2e8b3e">
              <path d="M99 40 Q90 34 83 40 Q92 38 99 43Z" />
              <path d="M99 40 Q96 31 88 30 Q95 34 99 43Z" />
              <path d="M99 40 Q104 31 112 32 Q104 36 99 43Z" />
              <path d="M99 40 Q108 36 114 42 Q106 40 99 43Z" />
            </g>
            {/* 전통 배(프로아): 선체, 돛, 균형 장치 */}
            <path d="M52 63 Q64 69 78 63 L76 60.5 H54Z" fill="#7c4a1e" />
            <path d="M66 60.5 V40 L78 58Z" fill="#fff7e6" stroke="#caa86a" strokeWidth="0.8" />
            <path d="M52 68 H72" stroke="#7c4a1e" strokeWidth="1.2" />
          </g>
          <path d="M80 12 C108 28 112 40 112 50 C112 62 108 72 80 88 C52 72 48 62 48 50 C48 40 52 28 80 12Z" fill="none" stroke="#c8102e" strokeWidth="2.4" />
          <text x="80" y="57.5" textAnchor="middle" fontSize="11" fontWeight="800" letterSpacing="0.6" fill="#c8102e" stroke="#fff" strokeWidth="1.1" paintOrder="stroke" fontFamily="system-ui, sans-serif">GUAM</text>
          <rect width="160" height="100" fill="url(#ld-shade)" />
        </g>
        {/* 길과 달리는 셔틀 */}
        <rect x="0" y="130" width="240" height="20" fill="#475569" />
        <path className="loading-road" d="M0 140 H240" stroke="#fde68a" strokeWidth="2" strokeDasharray="12 10" fill="none" />
        <g className="loading-bus">
          <text y="141" fontSize="26">🚌</text>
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
