import type { ReactNode } from "react";

/** 상태 표시용 알약 라벨(운행 중·다음·막차 등). 색 조합은 여기서만 정한다. */
export type PillTone = "live" | "muted" | "last" | "accent";

const TONES: Record<Exclude<PillTone, "accent">, string> = {
  live: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300",
  muted: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
  last: "bg-violet-100 text-violet-800 ring-1 ring-violet-300",
};

export function StatusPill({ tone, color, dot, children, className = "" }: {
  tone: PillTone;
  /** tone="accent" 일 때 셔틀 고유 색(연한 배경·테두리로만 쓰고 글씨는 진하게 유지) */
  color?: string;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const base = `inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold leading-4 ${className}`;
  if (tone === "accent") {
    const c = color ?? "#14b8a6";
    return <span className={`${base} text-slate-800`} style={{ background: `${c}33`, boxShadow: `inset 0 0 0 1px ${c}99` }}>{children}</span>;
  }
  return (
    <span className={`${base} ${TONES[tone]}`}>
      {dot && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
