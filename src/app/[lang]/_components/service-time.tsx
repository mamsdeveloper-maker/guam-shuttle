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

const INK = "#241a45";

/** 야자수 잎 하나: 줄기 끝(0,0)에서 각도 deg 방향으로 휘어 늘어지는 뾰족한 잎 모양 */
function frond(deg: number, len: number): string {
  const r = (deg * Math.PI) / 180;
  const ex = len * Math.cos(r);
  const ey = len * Math.sin(r) + len * 0.32; // 끝이 아래로 처진다
  const mx = (len * 0.55) * Math.cos(r);
  const my = (len * 0.55) * Math.sin(r) - len * 0.14;
  const nx = -Math.sin(r) * 2.6;
  const ny = Math.cos(r) * 2.6;
  return `M0 0 Q${(mx + nx).toFixed(1)} ${(my + ny).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)} Q${(mx - nx).toFixed(1)} ${(my - ny).toFixed(1)} 0 0Z`;
}

function Palm({ x, y, h, lean, className }: { x: number; y: number; h: number; lean: number; className?: string }) {
  const tx = x + lean;
  const ty = y - h;
  const angles = [-172, -148, -125, -100, -78, -55, -32, -8];
  return (
    <g className={className} style={{ transformOrigin: `${x}px ${y}px` }}>
      <path d={`M${x} ${y} Q${x + lean * 0.2} ${y - h * 0.55} ${tx} ${ty}`} fill="none" stroke={INK} strokeWidth={h > 40 ? 4 : 3} strokeLinecap="round" />
      <g transform={`translate(${tx} ${ty})`} fill={INK}>
        {angles.map((a, i) => <path key={a} d={frond(a, i % 2 ? h * 0.55 : h * 0.68)} />)}
        <circle cx="-2" cy="3" r="2.2" />
        <circle cx="2.4" cy="3.4" r="2.2" />
      </g>
    </g>
  );
}

/**
 * 대기 화면: 괌의 노을 해변을 실루엣으로 표현한 일러스트.
 * 노을빛 하늘과 바다 위로 야자수와 절벽, 항해하는 전통 배(프로아)가 검붉은 보랏빛 실루엣으로 보인다.
 * 문구는 html lang 에 맞춰 CSS(:lang)로 고른다.
 */
export function PageLoading() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col items-center gap-3 rounded-xl bg-white py-8 shadow-sm ring-1 ring-slate-200">
      <svg viewBox="0 0 240 150" width="280" height="175" aria-hidden className="max-w-full overflow-hidden rounded-2xl">
        <defs>
          <linearGradient id="ld-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4a3f8f" />
            <stop offset="0.45" stopColor="#d9627a" />
            <stop offset="0.8" stopColor="#ff9f6b" />
            <stop offset="1" stopColor="#ffd08a" />
          </linearGradient>
          <linearGradient id="ld-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff9a6a" />
            <stop offset="0.35" stopColor="#b64f7c" />
            <stop offset="1" stopColor="#3a2a6b" />
          </linearGradient>
          <radialGradient id="ld-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fff3c4" stopOpacity="0.95" />
            <stop offset="0.35" stopColor="#ffd27a" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ff9f6b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="240" height="150" fill="url(#ld-sky)" />
        {/* 해와 번지는 빛 */}
        <circle className="loading-sun" cx="118" cy="88" r="52" fill="url(#ld-glow)" />
        <path d="M100 88 A18 18 0 0 1 136 88Z" fill="#fff0b8" />
        {/* 바다와 물결에 비친 빛 */}
        <rect y="88" width="240" height="62" fill="url(#ld-sea)" />
        <g stroke="#ffe3a0" strokeLinecap="round" className="loading-shimmer">
          <path d="M104 93 H132" strokeWidth="2.2" />
          <path d="M108 99 H128" strokeWidth="2" opacity="0.85" />
          <path d="M101 105 H122 M128 105 H137" strokeWidth="2" opacity="0.7" />
          <path d="M110 112 H126" strokeWidth="1.8" opacity="0.55" />
          <path d="M104 119 H114 M121 119 H132" strokeWidth="1.6" opacity="0.4" />
          <path d="M112 127 H124" strokeWidth="1.4" opacity="0.28" />
        </g>
        <g fill="none" strokeLinecap="round" stroke="#ffc58c" opacity="0.35">
          <path className="loading-wave" d="M-40 100 q10-4 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" strokeWidth="1.2" />
          <path className="loading-wave loading-wave-2" d="M-40 116 q12-5 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0" strokeWidth="1.4" />
        </g>
        {/* 갈매기 */}
        <g className="loading-bird" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round">
          <path d="M148 38 q4-5 8 0 q4-5 8 0" />
          <path d="M170 50 q3-4 6 0 q3-4 6 0" />
        </g>
        {/* 왼쪽 절벽 (수직으로 깎인 해안 절벽) */}
        <path d="M0 90 V56 L9 53 L16 40 L28 38 L31 50 L38 58 L40 72 L52 90Z" fill={INK} />
        {/* 항해하는 전통 배(프로아) */}
        <g className="loading-proa">
          <g className="loading-bob" fill={INK} stroke={INK}>
            <path d="M12 -3 L12 -36 Q27 -22 38 -5Z" strokeWidth="0.8" strokeLinejoin="round" />
            <rect x="11" y="-37" width="2" height="36" stroke="none" />
            <path d="M-3 0 Q18 9 42 -1 L40 -5 H0Z" strokeWidth="0.8" />
            <path d="M7 -1 L-8 7 M29 -1 L19 8" fill="none" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M-16 8 Q4 12 24 8 Q4 4 -16 8Z" strokeWidth="0.8" />
          </g>
        </g>
        {/* 오른쪽 해변과 야자수 */}
        <path d="M150 150 Q172 100 214 94 Q232 92 240 96 V150Z" fill={INK} />
        <Palm x={198} y={98} h={50} lean={-8} className="loading-palm" />
        <Palm x={222} y={100} h={34} lean={5} className="loading-palm loading-palm-2" />
        <Palm x={176} y={106} h={26} lean={-4} className="loading-palm loading-palm-3" />
      </svg>
      <p className="text-sm text-slate-500">
        <span className="ld-t ld-ko">Håfa Adai! 잠시만 기다려 주세요…</span>
        <span className="ld-t ld-en">Håfa Adai! Just a moment…</span>
        <span className="ld-t ld-ja">Håfa Adai! 少々お待ちください…</span>
      </p>
    </div>
  );
}
