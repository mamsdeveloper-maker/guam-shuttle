"use client";

import { useId, useRef, useState } from "react";
import type { BusPosition } from "@/domain/timetable/bus-position";
import type { Pt, Schematic } from "@/lib/schematics";
import { placeMarks } from "@/lib/schematics/mark-layout";

export interface SchematicStop {
  code: string;
  name: string;
  href?: string;
  /** 좌표가 있으면 마커를 눌렀을 때 구글맵을 새 창으로 연다 (정류장 좌표만 전달) */
  lat?: number | null;
  lng?: number | null;
}

function segLen(a: Pt, b: Pt) {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

/** 경로의 처음부터 비율 f(0~1)까지 잘라 낸 점들과 끝점·진행 방향 */
function cut(path: Pt[], f: number): { pts: Pt[]; end: Pt; angle: number } {
  const total = path.slice(1).reduce((s, p, i) => s + segLen(path[i], p), 0);
  let left = Math.max(0, Math.min(1, f)) * total;
  const pts: Pt[] = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const l = segLen(a, b);
    if (left <= l || i === path.length - 1) {
      const r = l === 0 ? 0 : Math.min(1, left / l);
      const end: Pt = [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
      pts.push(end);
      return { pts, end, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    left -= l;
    pts.push(b);
  }
  return { pts, end: path[0], angle: 0 };
}

/** 일정 짜기: 지도 위에 강조할 이동 경로 */
export interface MapOverlay {
  /** 탄 구간: 정차 정류장 코드 순서 + 그 셔틀 색 */
  rides: { codes: string[]; color: string }[];
  /** 걸어서 이동하는 구간 (정류장 코드 쌍) — 점선으로 잇는다 */
  walks: [string, string][];
  /** 정류장 위에 붙일 말풍선 (승차·하차·도보) */
  marks: { code: string; text: string; kind: "board" | "alight" | "walk" }[];
}

/** 정류장 a→b 도식 경로: 정의된 구간을 길이순으로 이어 붙인다(정차하지 않는 정류장 건너뛰기 포함) */
function routeBetween(sc: Schematic, a: string, b: string): Pt[] {
  const direct = sc.segments[`${a}>${b}`];
  if (direct) return direct;
  const dist = new Map<string, number>([[a, 0]]);
  const prev = new Map<string, string>();
  const todo = new Set([a]);
  while (todo.size) {
    const u = [...todo].reduce((x, y) => (dist.get(x)! <= dist.get(y)! ? x : y));
    todo.delete(u);
    if (u === b) break;
    for (const [k, pts] of Object.entries(sc.segments)) {
      const [f, t] = k.split(">");
      if (f !== u) continue;
      const nd = dist.get(u)! + pts.slice(1).reduce((n, q, i) => n + segLen(pts[i], q), 0);
      if (nd < (dist.get(t) ?? Infinity)) { dist.set(t, nd); prev.set(t, u); todo.add(t); }
    }
  }
  if (!prev.has(b)) {
    const pa = sc.stops[a];
    const pb = sc.stops[b];
    return pa && pb ? [[pa.x, pa.y], [pb.x, pb.y]] : [];
  }
  const codes = [b];
  while (codes[0] !== a) codes.unshift(prev.get(codes[0])!);
  return codes.slice(1).flatMap((c, i) => { const seg = sc.segments[`${codes[i]}>${c}`]; return i ? seg.slice(1) : seg; });
}

/** 공식 노선도의 막차 색 */
export const LAST_BUS_COLOR = "#7b2d9e";
/** 도보 이동 표시색 (노선 빨강·파랑, 승차 초록, 하차 호박색과 구분) */
export const WALK_COLOR = "#0e7490";

const d = (pts: Pt[]) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

/**
 * 공식 노선도를 본떠 다시 그린 도식 지도 위에 노선·버스를 표시.
 * 구간 경로가 정의되지 않은 정류장 쌍은 점선 직선으로 그린다(경로 미확인).
 */
export function SchematicMap({ schematic: sc, stops, buses, trips, lastTrips, color, animMs, overlay, zoomLabels, openMapLabel }: {
  schematic: Schematic;
  /** 정류장을 누른 뒤 나오는 마커의 링크 문구 */
  openMapLabel: string;
  /** 노선 정차 순서대로 (같은 정류장 반복 가능) */
  stops: SchematicStop[];
  buses: BusPosition[];
  trips: (number | null)[][];
  /** 막차인 trips 인덱스 (보라색) */
  lastTrips: Set<number>;
  color: string;
  animMs: number;
  /** 일정 짜기 결과 경로 (있으면 전체 노선은 흐리게) */
  overlay?: MapOverlay;
  /** 확대·축소 버튼 문구 (있으면 버튼을 보인다) */
  zoomLabels?: { zoomIn: string; zoomOut: string; fitRoute: string; resetView: string };
}) {
  // 한 페이지에 지도가 여럿이어도 마커 id가 겹치지 않게
  const uid = useId().replace(/:/g, "");
  const arrowId = `arrow-${uid}`;
  const arrowLastId = `arrow-last-${uid}`;
  const shadowId = `shadow-${uid}`;
  // 확대·이동: 보이는 영역(viewBox)을 상태로 둔다
  const full = { x: 0, y: sc.minY ?? 0, w: sc.width };
  const [view, setView] = useState(full);
  const svgRef = useRef<SVGSVGElement>(null);
  // 잘못 눌러 바로 구글맵으로 나가지 않도록: 정류장을 누르면 마커를 띄우고, 마커를 눌러야 이동한다
  const [selected, setSelected] = useState<string | null>(null);
  const drag = useRef<{ px: number; py: number; vx: number; vy: number } | null>(null);
  const ratio = sc.height / sc.width;
  const clampView = (v: { x: number; y: number; w: number }) => {
    const w = Math.max(360, Math.min(sc.width, v.w));
    const h = w * ratio;
    return { w, x: Math.max(0, Math.min(sc.width - w, v.x)), y: Math.max(full.y, Math.min(full.y + sc.height - h, v.y)) };
  };
  // 확대할 때는 도보 구간(없으면 말풍선이 있는 곳)을 중심으로 당긴다
  const focus = (() => {
    const m = overlay?.marks.find((k) => k.kind === "walk") ?? overlay?.marks[0];
    const p = m && sc.stops[m.code];
    return p ? { x: p.x, y: p.y } : null;
  })();
  const zoomBy = (f: number) => setView((v) => {
    const w = Math.max(360, Math.min(sc.width, v.w / f));
    const cx = f > 1 && focus ? focus.x : v.x + v.w / 2;
    const cy = f > 1 && focus ? focus.y : v.y + (v.w * ratio) / 2;
    return clampView({ w, x: cx - w / 2, y: cy - (w * ratio) / 2 });
  });
  const fitRoute = () => {
    const pts: Pt[] = [];
    if (overlay) {
      for (const r of overlay.rides) for (let i = 1; i < r.codes.length; i++) pts.push(...routeBetween(sc, r.codes[i - 1], r.codes[i]));
      for (const m of overlay.marks) { const p = sc.stops[m.code]; if (p) pts.push([p.x, p.y]); }
    }
    if (!pts.length) return setView(full);
    const x0 = Math.min(...pts.map((q) => q[0])) - 260, x1 = Math.max(...pts.map((q) => q[0])) + 260;
    const y0 = Math.min(...pts.map((q) => q[1])) - 200, y1 = Math.max(...pts.map((q) => q[1])) + 200;
    const w = Math.max(x1 - x0, (y1 - y0) / ratio);
    setView(clampView({ w, x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - (w * ratio) / 2 }));
  };
  // 한 손가락(마우스) 드래그 = 이동(확대 중에만), 두 손가락 = 핀치 확대·축소
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; w: number; ax: number; ay: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    if (!(e.target as Element).closest("[data-stop]")) setSelected(null);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const el = svgRef.current;
    if (!zoomLabels || !el) return;
    if (pointers.current.size === 2) {
      const [p, q] = [...pointers.current.values()];
      const r = el.getBoundingClientRect();
      const k = view.w / r.width;
      drag.current = null;
      // ax, ay: 두 손가락 가운데에 있던 지도 좌표 (확대하는 동안 손가락 밑에 유지)
      pinch.current = { dist: Math.hypot(p.x - q.x, p.y - q.y) || 1, w: view.w, ax: view.x + ((p.x + q.x) / 2 - r.left) * k, ay: view.y + ((p.y + q.y) / 2 - r.top) * k };
    } else if (pointers.current.size === 1 && view.w < sc.width) {
      drag.current = { px: e.clientX, py: e.clientY, vx: view.x, vy: view.y };
    }
  };
  const onMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const el = svgRef.current;
    if (!el) return;
    const pc = pinch.current;
    if (pc && pointers.current.size >= 2) {
      const [p, q] = [...pointers.current.values()];
      const r = el.getBoundingClientRect();
      const w = Math.max(360, Math.min(sc.width, pc.w * pc.dist / (Math.hypot(p.x - q.x, p.y - q.y) || 1)));
      const k = w / r.width;
      setView(clampView({ w, x: pc.ax - ((p.x + q.x) / 2 - r.left) * k, y: pc.ay - ((p.y + q.y) / 2 - r.top) * k }));
      return;
    }
    const d0 = drag.current;
    if (!d0) return;
    if (Math.hypot(e.clientX - d0.px, e.clientY - d0.py) < 4) return;
    // 실제로 끌기 시작한 뒤에 잡아야 확대 중에도 정류장 링크를 누를 수 있다
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
    const k = view.w / el.clientWidth;
    setView(clampView({ w: view.w, x: d0.vx - (e.clientX - d0.px) * k, y: d0.vy - (e.clientY - d0.py) * k }));
  };
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    drag.current = null;
    if (pointers.current.size < 2) pinch.current = null;
  };
  const pathOf = (from: number, to: number): { pts: Pt[]; known: boolean } => {
    const a = stops[from].code;
    const b = stops[to].code;
    const known = sc.segments[`${a}>${b}`];
    if (known) return { pts: known, known: true };
    // 건너뛴 정류장이 있으면 사이 구간을 이어 붙인다
    const chain = Array.from({ length: to - from }, (_, k) => sc.segments[`${stops[from + k].code}>${stops[from + k + 1].code}`]);
    if (chain.length > 1 && chain.every(Boolean)) return { pts: chain.flatMap((p, k) => (k ? p.slice(1) : p)), known: true };
    const pa = sc.stops[a];
    const pb = sc.stops[b];
    return { pts: pa && pb ? [[pa.x, pa.y], [pb.x, pb.y]] : [], known: false };
  };

  // 지금 운행 편이 지나가는 구간
  const active = buses.map((b) => {
    const t = trips[b.trip];
    const served = t.flatMap((m, i) => (m === null ? [] : [i]));
    const legs = served.slice(1).map((to, k) => ({ from: served[k], to, ...pathOf(served[k], to) }));
    return { bus: b, served: new Set(served), legs, c: lastTrips.has(b.trip) && sc.lastBusSegments?.length ? LAST_BUS_COLOR : color };
  });
  const servedAny = (code: string) =>
    active.length === 0 || active.some((a) => stops.some((s, i) => s.code === code && a.served.has(i)));

  const uniqueStops = [...new Map(stops.map((s, i) => [s.code, { ...s, seqs: stops.flatMap((o, j) => (o.code === s.code ? [j + 1] : [])), first: i }])).values()];

  const zoomed = view.w < sc.width;
  return (
    <div className="relative">
    {zoomLabels && (
      <div className="absolute left-2 top-2 z-[1] flex flex-col gap-1 text-slate-700">
        {([["+", zoomLabels.zoomIn, () => zoomBy(1.5)], ["−", zoomLabels.zoomOut, () => zoomBy(1 / 1.5)], ...(overlay ? [["◎", zoomLabels.fitRoute, fitRoute]] : []), ["⤢", zoomLabels.resetView, () => setView(full)]] as [string, string, () => void][]).map(([sym, label, fn]) => (
          <button key={label} type="button" onClick={fn} aria-label={label} title={label} className="btn-icon">{sym}</button>
        ))}
      </div>
    )}
    <svg ref={svgRef} viewBox={`${view.x} ${view.y} ${view.w} ${view.w * ratio}`} className={`h-auto w-full rounded-lg border border-slate-200 ${zoomed ? "cursor-grab touch-none active:cursor-grabbing" : zoomLabels ? "touch-pan-y" : ""}`} role="img"
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={onUp}>
      <defs>
        <filter id={shadowId} x="-20%" y="-40%" width="140%" height="190%"><feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.28" /></filter>
        <marker id={arrowId} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="34" markerHeight="34" markerUnits="userSpaceOnUse" orient="auto">
          <path d="M2,1.5 L8,5 L2,8.5" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </marker>
        {overlay && [...new Set(overlay.rides.map((r) => r.color))].map((c) => (
          <marker key={c} id={`${arrowId}-${c.slice(1)}`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="34" markerHeight="34" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M2,1.5 L8,5 L2,8.5" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </marker>
        ))}
        <marker id={arrowLastId} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="30" markerHeight="30" markerUnits="userSpaceOnUse" orient="auto">
          <path d="M2,1.5 L8,5 L2,8.5" fill="none" stroke={LAST_BUS_COLOR} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>
      <rect y={sc.minY ?? 0} width={sc.width} height={sc.height} fill="#f3f0e8" />
      <path d={sc.sea} fill="#d4e6f4" stroke="#b7d2e8" strokeWidth={4} />
      {/* 도로: 회색 테두리 + 흰 노면 (노선이 지나는 길 포함) */}
      {[...sc.roads, ...Object.values(sc.segments).map(d)].map((r, i) => (
        <path key={`c${i}`} d={r} fill="none" stroke="#d6d1c4" strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {[...sc.roads, ...Object.values(sc.segments).map(d)].map((r, i) => (
        <path key={`r${i}`} d={r} fill="none" stroke="#fff" strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" />
      ))}

      {/* 전체 노선 (연하게) + 방향 화살표 */}
      {Object.entries(sc.segments).map(([k, pts]) => {
        const last = sc.lastBusSegments?.includes(k) ?? false;
        return (
          <g key={k} opacity={overlay ? 0.45 : active.length ? 0.3 : 0.85}>
            <path d={d(pts)} fill="none" stroke={overlay ? "#94a3b8" : last ? LAST_BUS_COLOR : color} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"
              strokeDasharray={last && !overlay ? "18 10" : undefined} />
            {!overlay && [0.3, 0.7].map((f) => {
              const m = cut(pts, f);
              return <path key={f} d={`M${m.end[0]},${m.end[1]} l${Math.cos(m.angle) * 0.1},${Math.sin(m.angle) * 0.1}`} stroke="none" markerEnd={`url(#${last ? arrowLastId : arrowId})`} />;
            })}
          </g>
        );
      })}

      {/* 운행 중인 편: 이번 편 경로 + 지나온 구간 */}
      {active.map(({ bus, legs, c }) => (
        <g key={bus.trip}>
          {legs.map((l) => (
            <path key={`${l.from}-${l.to}`} d={d(l.pts)} fill="none" stroke={c} strokeWidth={7} opacity={0.45}
              strokeDasharray={l.known ? undefined : "14 12"} strokeLinejoin="round" />
          ))}
          {legs.map((l) => {
            const done = l.to <= bus.from ? 1 : l.from === bus.from && l.to === bus.to ? bus.p : 0;
            if (!done) return null;
            return <path key={`t${l.from}-${l.to}`} d={d(cut(l.pts, done).pts)} fill="none" stroke={c} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />;
          })}
        </g>
      ))}

      {overlay && (
        <g>
          {overlay.rides.flatMap((r, ri) => r.codes.slice(1).map((c, i) => ({ key: `${ri}-${i}`, color: r.color, pts: routeBetween(sc, r.codes[i], c) }))).map(({ key, pts, color: rc }) => pts.length > 1 && (
            <g key={key}>
              <path d={d(pts)} fill="none" stroke="#fff" strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" />
              <path d={d(pts)} fill="none" stroke={rc} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />
              {[0.5].map((f) => { const m = cut(pts, f); return <path key={f} d={`M${m.end[0]},${m.end[1]} l${Math.cos(m.angle) * 0.1},${Math.sin(m.angle) * 0.1}`} stroke="none" markerEnd={`url(#${arrowId}-${rc.slice(1)})`} />; })}
            </g>
          ))}
        </g>
      )}

      {/* 정류장 */}
      {uniqueStops.map((s) => {
        const p = sc.stops[s.code];
        if (!p) return null;
        const on = servedAny(s.code);
        const tx = p.anchor === "left" ? -42 : p.anchor === "right" ? 42 : 0;
        const ty = p.anchor === "above" ? -48 : p.anchor === "below" ? 66 : 10;
        const [lx, ly] = p.labelAt ?? [p.x + tx, p.y + ty];
        return (
          <g key={s.code} data-stop role="button" tabIndex={0} aria-label={s.name} aria-expanded={selected === s.code} className="cursor-pointer outline-none [-webkit-tap-highlight-color:transparent] [&:focus-visible>circle]:stroke-teal-500"
            onClick={() => setSelected(selected === s.code ? null : s.code)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(selected === s.code ? null : s.code); } }}>
            {p.labelAt && !p.hideLabel && <line x1={p.x} y1={p.y} x2={p.anchor === "left" ? lx + 6 : lx - 6} y2={ly - 10} stroke="#475569" strokeWidth={3} />}
            <circle cx={p.x} cy={p.y} r={sc.compact ? 15 : 27} fill="#fff" stroke={on ? color : "#cbd5e1"} strokeWidth={sc.compact ? 6 : 7} />
            <text x={p.x} y={p.y + 10} textAnchor="middle" fontSize={28} fontWeight={800} fill={on ? "#1e293b" : "#94a3b8"}>{p.label}</text>
            {!p.hideLabel && <text x={lx} y={ly} textAnchor={p.anchor === "left" ? "end" : p.anchor === "right" ? "start" : "middle"} fontSize={28} fontWeight={600}
              fill={on ? "#334155" : "#94a3b8"} stroke="#fff" strokeWidth={8} paintOrder="stroke">
              {s.name}
            </text>}
          </g>
        );
      })}

      {overlay && <g pointerEvents="none">
          {/* 도보: 흰 테두리 위에 굵은 점선 */}
          {overlay.walks.map(([a, b]) => {
            const pa = sc.stops[a];
            const pb = sc.stops[b];
            return pa && pb && a !== b ? (
              <g key={`${a}-${b}`}>
                <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="#fff" strokeWidth={20} strokeLinecap="round" />
                <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke={WALK_COLOR} strokeWidth={10} strokeDasharray="1 13" strokeLinecap="round" />
              </g>
            ) : null;
          })}
      </g>}

      {overlay && (() => {
        const placedMarks = placeMarks(sc, new Map(stops.map((s) => [s.code, s.name])), overlay.marks);
        const accentOf = (k: "board" | "alight" | "walk") => (k === "board" ? "#16a34a" : k === "alight" ? "#d97706" : WALK_COLOR);
        return (
          <>
            {/* 연결선을 먼저 모두 그려 말풍선이 항상 선 위에 오게 한다 */}
            {placedMarks.map((pm, i) => pm && <line key={`l${i}`} x1={pm.line.x1} y1={pm.line.y1} x2={pm.line.x2} y2={pm.line.y2} stroke={accentOf(overlay.marks[i].kind)} strokeWidth={6} strokeLinecap="round" pointerEvents="none" />)}
            {placedMarks.map((pm, i) => {
        const m = overlay.marks[i];
        if (!pm) return null;
        // 흰 말풍선 + 색 아이콘: 노선 색(빨강·파랑)과 섞이지 않고 베이지 지도 위에서도 또렷하다
        const accent = m.kind === "board" ? "#16a34a" : m.kind === "alight" ? "#d97706" : WALK_COLOR;
        const ix = pm.cx - pm.w / 2 + 25;
        return (
          <g key={`m${i}`} pointerEvents="none">
            <rect x={pm.cx - pm.w / 2} y={pm.cy - pm.h / 2} width={pm.w} height={pm.h} rx={20} fill="#fff" stroke={accent} strokeWidth={4} filter={`url(#${shadowId})`} />
            <circle cx={ix} cy={pm.cy} r={14} fill={accent} />
            {m.kind === "walk" ? (
              <g stroke="#fff" strokeWidth={2.6} strokeLinecap="round" fill="none">
                <circle cx={ix + 1} cy={pm.cy - 8} r={2.6} fill="#fff" stroke="none" />
                <path d={`M${ix + 1},${pm.cy - 4} L${ix},${pm.cy + 3} M${ix},${pm.cy + 3} L${ix - 4},${pm.cy + 9} M${ix},${pm.cy + 3} L${ix + 4},${pm.cy + 9} M${ix - 4},${pm.cy - 2} L${ix + 5},${pm.cy - 2}`} />
              </g>
            ) : m.kind === "board"
              ? <path d={`M${ix - 4},${pm.cy - 7} L${ix + 7},${pm.cy} L${ix - 4},${pm.cy + 7} Z`} fill="#fff" />
              : <path d={`M${ix - 5},${pm.cy + 8} V${pm.cy - 8} M${ix - 5},${pm.cy - 8} H${ix + 7} L${ix + 3},${pm.cy - 3} L${ix + 7},${pm.cy + 2} H${ix - 5}`} fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
            <text x={ix + 24} y={pm.cy + 9} fontSize={26} fontWeight={700} fill="#1e293b">{m.text}</text>
          </g>
        );
            })}
          </>
        );
      })()}

      {/* 버스 */}
      {active.map(({ bus, legs, c }) => {
        const leg = legs.find((l) => l.from === bus.from && l.to === bus.to);
        const pos = leg ? cut(leg.pts, bus.p).end : (() => { const p = sc.stops[stops[bus.from].code]; return [p?.x ?? 0, p?.y ?? 0] as Pt; })();
        return (
          <g key={`bus${bus.trip}`} style={{ transform: `translate(${pos[0]}px, ${pos[1]}px)`, transition: `transform ${animMs}ms linear` }}>
            {/* 모바일에서 도식이 축소돼도 보이도록 크게 그리고, 퍼지는 고리로 눈에 띄게 한다 */}
            <circle r={62} fill="none" stroke={c} strokeWidth={6} opacity={0.5}>
              <animate attributeName="r" values="62;100;62" dur="2s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.55;0;0.55" dur="2s" repeatCount="indefinite" />
            </circle>
            <circle r={62} fill="#fff" stroke={c} strokeWidth={9} />
            <text y={26} textAnchor="middle" fontSize={72} className={bus.atStop === null ? "animate-bus-bob" : ""}>🚌</text>
          </g>
        );
      })}
    </svg>
    {(() => {
      const s = uniqueStops.find((u) => u.code === selected);
      const p = s && sc.stops[s.code];
      if (!s || !p) return null;
      const left = ((p.x - view.x) / view.w) * 100;
      const top = ((p.y - view.y) / (view.w * ratio)) * 100;
      if (left < 0 || left > 100 || top < 0 || top > 100) return null;
      const external = s.lat != null && s.lng != null;
      const href = external ? `https://www.google.com/maps/search/?api=1&query=${s.lat!.toFixed(6)},${s.lng!.toFixed(6)}` : s.href;
      const below = top < 40;
      return (
        <div className="absolute z-[2] w-max max-w-[75%] rounded-2xl bg-white px-3 py-2 text-center shadow-lg ring-1 ring-teal-200"
          style={{ left: `${left}%`, top: `${top}%`, transform: `translate(-${left}%, ${below ? "22px" : "calc(-100% - 22px)"})` }}>
          <p className="text-xs font-bold text-slate-800">📍 {s.name}</p>
          {href && <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} onClick={() => setSelected(null)} className="btn-outline mt-1.5 min-h-9 text-xs">{openMapLabel}{external ? " ↗" : " ›"}</a>}
        </div>
      );
    })()}
    </div>
  );
}