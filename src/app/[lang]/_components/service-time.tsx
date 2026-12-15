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

/** 야자수 잎 하나: 줄기 끝(0,0)에서 각도 deg 방향으로 휘어 늘어지는 뾰족한 잎 모양 */
function frond(deg: number, len: number): string {
  const r = (deg * Math.PI) / 180;
  const ex = len * Math.cos(r);
  const ey = len * Math.sin(r) + len * 0.3;
  const mx = len * 0.55 * Math.cos(r);
  const my = len * 0.55 * Math.sin(r) - len * 0.13;
  const nx = -Math.sin(r) * 5;
  const ny = Math.cos(r) * 5;
  return `M0 0 Q${(mx + nx).toFixed(1)} ${(my + ny).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)} Q${(mx - nx).toFixed(1)} ${(my - ny).toFixed(1)} 0 0Z`;
}

/** 모서리에서 뻗어 나오는 야자수 잎 다발 */
function PalmLeaves({ angles, len, className }: { angles: number[]; len: number; className?: string }) {
  return (
    <g className={className}>
      {angles.map((a, i) => (
        <g key={a}>
          <path d={frond(a, i % 2 ? len * 0.82 : len)} fill={i % 2 ? "#4f9a2f" : "#6db83f"} />
          <path d={frond(a, i % 2 ? len * 0.8 : len * 0.97)} fill="none" stroke="#2f6f1d" strokeWidth="0.8" opacity="0.55" />
        </g>
      ))}
    </g>
  );
}

/** 히비스커스(무궁화속) 꽃: 괌 사람들이 즐겨 쓰는 열대 꽃 */
function Hibiscus() {
  return (
    <g>
      <path d="M-34 6 Q-16 -24 6 -10 Q-8 8 -34 6Z" fill="#2f7a46" />
      <path d="M30 10 Q20 -18 -2 -8 Q10 10 30 10Z" fill="#3b8a52" />
      {[0, 72, 144, 216, 288].map((r) => (
        <path key={r} transform={`rotate(${r})`} d="M0 0 C-17 -8 -19 -30 0 -36 C19 -30 17 -8 0 0Z" fill="#ff7a8e" stroke="#ff5a73" strokeWidth="0.6" />
      ))}
      <circle r="8" fill="#d63a5a" opacity="0.65" />
      <path d="M0 0 Q9 -14 20 -22" fill="none" stroke="#f7d251" strokeWidth="2" strokeLinecap="round" />
      <circle cx="20.5" cy="-22.5" r="2.6" fill="#f7a82c" />
      <circle cx="16" cy="-17" r="1.6" fill="#f7a82c" />
    </g>
  );
}

/**
 * 대기 화면: 맑은 하늘과 청록빛 바다, 반투명 유리 카드 속 회전 링과 안내 문구.
 * 배경에 실제 사진을 쓰려면 .loading-scene 의 background-image 에 압축한 이미지(수십 KB)를 추가한다.
 * 문구는 html lang 에 맞춰 CSS(:lang)로 고른다.
 */
export function PageLoading() {
  return (
    <div role="status" aria-busy="true" className="loading-scene relative mx-auto flex min-h-[28rem] pb-8 w-full max-w-md flex-col items-center overflow-hidden rounded-3xl shadow-lg ring-1 ring-sky-200">
      {/* 하늘의 구름과 모서리 야자수 */}
      <svg viewBox="0 0 400 440" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 h-full w-full">
        <g fill="#fff" opacity="0.92">
          <g className="loading-cloud"><ellipse cx="56" cy="52" rx="44" ry="13" /><ellipse cx="86" cy="40" rx="30" ry="15" /><ellipse cx="34" cy="44" rx="24" ry="11" /></g>
          <g className="loading-cloud loading-cloud-2"><ellipse cx="318" cy="150" rx="34" ry="10" /><ellipse cx="338" cy="140" rx="22" ry="11" /></g>
          <g className="loading-cloud loading-cloud-3"><ellipse cx="108" cy="150" rx="30" ry="9" opacity="0.8" /><ellipse cx="126" cy="142" rx="18" ry="9" opacity="0.8" /></g>
        </g>
        {/* 멀리 보이는 해안 절벽과 호텔 */}
        <path d="M228 206 Q250 190 300 188 L300 214 L228 214Z" fill="#4c9a5a" opacity="0.9" />
        <g fill="#f4f7fa">
          <rect x="292" y="168" width="22" height="46" rx="1.5" />
          <rect x="270" y="190" width="24" height="24" rx="1.5" opacity="0.95" />
        </g>
        <g fill="#9bb5c9" opacity="0.7">
          {[0, 1, 2, 3, 4].map((i) => <rect key={i} x="295" y={173 + i * 8} width="16" height="1.6" />)}
        </g>
        {/* 바다: 밀려오는 파도 결과 반짝이는 햇빛 */}
        <g fill="none" strokeLinecap="round">
          <path style={{ ["--wl" as string]: "-40px" }} className="loading-wave" d="M-80 226 q10-3 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" stroke="#fff" strokeWidth="1" opacity="0.55" />
          <path style={{ ["--wl" as string]: "-56px" }} className="loading-wave loading-wave-2" d="M-80 252 q14-5 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0" stroke="#fff" strokeWidth="1.4" opacity="0.5" />
          <path style={{ ["--wl" as string]: "-72px" }} className="loading-wave loading-wave-3" d="M-80 288 q18-7 36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0" stroke="#fff" strokeWidth="1.8" opacity="0.45" />
          <path style={{ ["--wl" as string]: "-88px" }} className="loading-wave loading-wave-2" d="M-80 336 q22-9 44-0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0" stroke="#e9fffb" strokeWidth="2.2" opacity="0.4" />
          <path style={{ ["--wl" as string]: "-104px" }} className="loading-wave loading-wave-3" d="M-80 392 q26-11 52 0 t52 0 t52 0 t52 0 t52 0 t52 0 t52 0 t52 0 t52 0" stroke="#e9fffb" strokeWidth="2.6" opacity="0.35" />
        </g>
        <g fill="#fff">
          {[[92, 236, 0], [150, 246, 0.6], [214, 230, 1.1], [276, 244, 0.3], [330, 236, 1.5], [120, 272, 0.9], [236, 268, 0.2], [300, 280, 1.3], [70, 302, 0.7], [182, 296, 1.7], [350, 318, 0.4]].map(([x, y, d]) => (
            <path key={`${x}-${y}`} className="loading-sparkle" style={{ animationDelay: `${d}s`, transformOrigin: `${x}px ${y}px` }} d={`M${x} ${y - 5} L${x + 1.4} ${y - 1.4} L${x + 5} ${y} L${x + 1.4} ${y + 1.4} L${x} ${y + 5} L${x - 1.4} ${y + 1.4} L${x - 5} ${y} L${x - 1.4} ${y - 1.4}Z`} />
          ))}
        </g>
        {/* 수평선을 지나는 돛단배 */}
        <g className="loading-sailboat">
          <g className="loading-bob">
            <path d="M0 0 L0 -17 L11 -2Z" fill="#fff" />
            <path d="M-2 0 H14 L11 4 H1Z" fill="#8a5a33" />
          </g>
        </g>
        {/* 하늘을 나는 갈매기 */}
        <g className="loading-gull" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M0 0 q5-6 10 0 q5-6 10 0">
            <animate attributeName="d" dur="0.9s" repeatCount="indefinite" values="M0 0 q5-6 10 0 q5-6 10 0;M0 0 q5 2 10 0 q5 2 10 0;M0 0 q5-6 10 0 q5-6 10 0" />
          </path>
        </g>
        <g className="loading-gull loading-gull-2" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M0 0 q4-5 8 0 q4-5 8 0">
            <animate attributeName="d" dur="0.75s" repeatCount="indefinite" values="M0 0 q4-5 8 0 q4-5 8 0;M0 0 q4 2 8 0 q4 2 8 0;M0 0 q4-5 8 0 q4-5 8 0" />
          </path>
        </g>
        {/* 떨어지는 히비스커스 꽃잎 */}
        {[[70, 0], [160, 2.2], [250, 4.4], [330, 1.1]].map(([x, d]) => (
          <g key={x} className="loading-petal" style={{ animationDelay: `${d}s`, left: 0 }} transform={`translate(${x} 0)`}>
            <g className="loading-petal-inner">
              <path d="M0 0 C-5 -3 -6 -10 0 -12 C6 -10 5 -3 0 0Z" fill="#ff8aa0" opacity="0.9" />
            </g>
          </g>
        ))}
        {/* 오른쪽 위·아래 야자수 */}
        <g transform="translate(410 -14)"><PalmLeaves angles={[188, 168, 148, 128, 108, 90]} len={175} className="loading-palm" /></g>
        <g transform="translate(410 452)"><PalmLeaves angles={[-195, -168, -142, -116]} len={120} className="loading-palm loading-palm-2" /></g>
        <g transform="translate(-10 458)"><PalmLeaves angles={[-78, -55, -32, -10]} len={105} className="loading-palm loading-palm-3" /></g>
        {/* 점선 비행 경로와 비행기 */}
        <path id="ld-route" d="M52 226 Q96 176 180 156 T346 118" fill="none" stroke="#fff" strokeWidth="1.8" strokeDasharray="6 6" opacity="0.9" />
        <path d="M52 218 c-6 0-9 4-9 8 c0 6 9 14 9 14 s9-8 9-14 c0-4-3-8-9-8Z" fill="#fff" />
        <circle cx="52" cy="226" r="3.2" fill="#2aa3e6" />
        <g className="loading-plane">
          <path d="M0 0 l-4 -6 h4 l9 7 l14 -1 q5 0 5 3 q0 3 -5 3 l-14 -1 l-9 7 h-4 l4 -6 l-11 -1 l-5 3 h-3 l2 -4 l-2 -4 h3 l5 3Z" fill="#fff" stroke="#9cc3e6" strokeWidth="0.8" transform="translate(-14 -4) scale(0.9)" />
        </g>
      </svg>

      <div className="relative mt-9 flex flex-col items-center text-white drop-shadow-[0_1px_6px_rgba(0,70,140,0.45)]">
        <span className="loading-script text-6xl leading-none">Guam</span>
        <span className="mt-1.5 text-[10px] font-medium tracking-[0.32em]">GOOD VIBES ONLY</span>
      </div>

      {/* 유리 카드: 회전 링과 안내 문구 */}
      <div className="loading-glass relative mt-[9.5rem] flex w-[84%] flex-col items-center gap-4 rounded-[1.75rem] px-6 py-6 text-center text-white">
        <span className="loading-ring" aria-hidden />
        <p className="text-lg font-medium leading-snug drop-shadow-[0_1px_4px_rgba(0,70,140,0.5)]">
          <span className="ld-t ld-ko">데이터를 로딩 중입니다.<br />잠시만 기다려 주세요.</span>
          <span className="ld-t ld-en">Loading data.<br />Just a moment.</span>
          <span className="ld-t ld-ja">データを読み込み中です。<br />少々お待ちください。</span>
        </p>
        <svg viewBox="-50 -50 100 80" width="74" height="60" aria-hidden className="loading-flower absolute -bottom-5 -left-6">
          <Hibiscus />
        </svg>
      </div>

    </div>
  );
}
