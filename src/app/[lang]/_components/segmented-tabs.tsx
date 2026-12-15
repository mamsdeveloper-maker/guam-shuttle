"use client";

import type { ReactNode } from "react";

export type SegmentItem = { label: ReactNode; badge?: ReactNode };

/** 앱 전체에서 쓰는 알약형 탭(요일 구분·방향 구분 등). 스타일은 여기서만 정한다. */
export function SegmentedTabs({ items, active, onSelect, label }: {
  items: SegmentItem[];
  active: number;
  onSelect: (index: number) => void;
  label?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex gap-1 rounded-full bg-sky-100 p-1">
      {items.map((it, i) => (
        <button
          key={i}
          role="tab"
          type="button"
          aria-selected={i === active}
          onClick={() => onSelect(i)}
          className={`min-h-9 rounded-full px-4 text-sm transition ${i === active ? "bg-white font-bold text-teal-800 shadow-sm ring-1 ring-teal-300" : "font-semibold text-sky-900/70 hover:bg-white/60"}`}
        >
          {it.label}
          {it.badge}
        </button>
      ))}
    </div>
  );
}
