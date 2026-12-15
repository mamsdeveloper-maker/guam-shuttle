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
    <div role="status" aria-busy="true" className="loading-scene relative mx-auto flex min-h-[31rem] pb-8 w-full max-w-md flex-col items-center overflow-hidden rounded-3xl shadow-lg ring-1 ring-sky-200">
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
        {/* 오른쪽 위·아래 야자수 */}
        <g transform="translate(410 -14)"><PalmLeaves angles={[188, 168, 148, 128, 108, 90]} len={175} className="loading-palm" /></g>
        <g transform="translate(410 452)"><PalmLeaves angles={[-195, -168, -142, -116]} len={120} className="loading-palm loading-palm-2" /></g>
        <g transform="translate(-10 458)"><PalmLeaves angles={[-78, -55, -32, -10]} len={105} className="loading-palm loading-palm-3" /></g>
        {/* 점선 비행 경로와 비행기 */}
        <path id="ld-route" d="M52 232 Q110 196 200 204 T330 214" fill="none" stroke="#fff" strokeWidth="1.8" strokeDasharray="6 6" opacity="0.9" />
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
          <span className="ld-t ld-ko"><b className="text-cyan-200">괌</b>의 여행 정보를<br />불러오고 있습니다…</span>
          <span className="ld-t ld-en">Loading <b className="text-cyan-200">Guam</b><br />travel info…</span>
          <span className="ld-t ld-ja"><b className="text-cyan-200">グアム</b>の旅行情報を<br />読み込んでいます…</span>
        </p>
        <svg viewBox="-50 -50 100 80" width="74" height="60" aria-hidden className="loading-flower absolute -bottom-5 -left-6">
          <Hibiscus />
        </svg>
      </div>

      <div className="loading-glass relative mt-6 flex items-center gap-3 rounded-full px-5 py-2.5 text-sm text-white">
        <span aria-hidden>💡</span>
        <span aria-hidden className="h-4 w-px bg-white/60" />
        <span className="ld-t ld-ko">잠시만 기다려 주세요 😊</span>
        <span className="ld-t ld-en">Just a moment 😊</span>
        <span className="ld-t ld-ja">少々お待ちください 😊</span>
      </div>
    </div>
  );
}
