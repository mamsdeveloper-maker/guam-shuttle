import type { Schematic } from "./types";

export interface Box { x0: number; y0: number; x1: number; y1: number }
export interface Obstacle extends Box { code: string; kind: "stop" | "label" | "pill" }
export interface PlacedMark {
  cx: number; cy: number; w: number; h: number;
  /** 말풍선 가장자리에서 정류장 원 가장자리까지 잇는 선 */
  line: { x1: number; y1: number; x2: number; y2: number };
}

export const MARK_H = 40;
const LABEL_FONT = 28;

/** 글자 폭 추정 (라틴 ≈ 0.55em, 한중일 = 1em) */
export function textWidth(text: string, size: number): number {
  let w = 0;
  for (const ch of text) w += (ch.codePointAt(0) ?? 0) >= 0x2e80 ? size : size * 0.56;
  return w;
}

export const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

/** 지도에 이미 그려진 것(정류장 원, 정류장 이름) 의 차지 영역 */
/** 정류장 이름이 차지하는 영역 (렌더링과 같은 규칙: 위치와 글자 정렬) */
export function labelBox(p: Schematic["stops"][string], name: string): Box {
  const [lx, ly] = p.labelAt ?? [p.x + (p.anchor === "left" ? -42 : p.anchor === "right" ? 42 : 0), p.y + (p.anchor === "above" ? -48 : p.anchor === "below" ? 66 : 10)];
  const w = textWidth(name, LABEL_FONT) + 8;
  const x0 = p.anchor === "left" ? lx - w : p.anchor === "right" ? lx : lx - w / 2;
  return { x0, y0: ly - LABEL_FONT, x1: x0 + w, y1: ly + 8 };
}

/** 지도에 이미 그려진 것(정류장 원, 정류장 이름) 의 차지 영역 */
export function obstacles(sc: Schematic, names: Map<string, string>): Obstacle[] {
  const out: Obstacle[] = [];
  for (const [code, p] of Object.entries(sc.stops)) {
    const r = sc.compact ? 22 : 34;
    out.push({ code, kind: "stop", x0: p.x - r, y0: p.y - r, x1: p.x + r, y1: p.y + r });
    const name = names.get(code);
    if (name && !p.hideLabel) out.push({ code, kind: "label", ...labelBox(p, name) });
  }
  return out;
}

/** 선분이 지나는 곳이 box 안에 드는 길이(px, 4px 간격 표본) */
export function segmentInside(x1: number, y1: number, x2: number, y2: number, b: Box): number {
  const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 4));
  let hit = 0;
  for (let i = 0; i <= n; i++) {
    const x = x1 + ((x2 - x1) * i) / n;
    const y = y1 + ((y2 - y1) * i) / n;
    if (x > b.x0 + 2 && x < b.x1 - 2 && y > b.y0 + 2 && y < b.y1 - 2) hit += 4;
  }
  return hit;
}

/**
 * 승차·하차 말풍선 자리 정하기. 후보(위·아래·옆·더 먼 곳)마다
 * 말풍선이 이름·원·다른 말풍선과 겹치는 면적 + 정류장에 잇는 선이 이름·다른 원을 가로지르는 길이를 벌점으로 매겨
 * 벌점 0인 첫 후보를, 없으면 가장 작은 후보를 쓴다.
 */
export function placeMarks(sc: Schematic, names: Map<string, string>, marks: { code: string; text: string }[]): (PlacedMark | null)[] {
  const fixed = obstacles(sc, names);
  const placed: (Box & { code: string })[] = [];
  const minY = sc.minY ?? 0;
  return marks.map((m) => {
    const p = sc.stops[m.code];
    if (!p) return null;
    // 왼쪽 아이콘(원) + 글자 + 오른쪽 여백
    const w = textWidth(m.text, 26) + 78;
    const h = MARK_H;
    const clampX = (x: number) => Math.max(w / 2 + 6, Math.min(sc.width - w / 2 - 6, x));
    const R = 36 + w / 2;
    // 가까운 자리부터 점점 먼 자리까지: 위·아래·옆, 그다음 비스듬히
    const cands: [number, number][] = [
      [clampX(p.x), p.y - 62], [clampX(p.x), p.y + 66], [p.x + R, p.y], [p.x - R, p.y],
    ];
    // 같은 정류장에 말풍선이 이미 있으면 그 위·아래에 차곡차곡 쌓는다 (선은 쌓인 말풍선 뒤로 지난다)
    for (const o of placed.filter((q) => q.code === m.code)) {
      const ox = (o.x0 + o.x1) / 2;
      cands.push([clampX(ox), o.y0 - 2 - h / 2 - 4], [clampX(ox), o.y1 + 2 + h / 2 + 4]);
    }
    // 붐비는 곳은 정류장 둘레를 반지름을 키워 가며 30°씩 돌아본다
    for (const r of [60, 100, 140, 190, 250, 320, 400]) {
      for (let deg = 0; deg < 360; deg += 30) {
        const rad = (deg * Math.PI) / 180;
        cands.push([clampX(p.x + Math.cos(rad) * (r + (w / 2) * Math.abs(Math.cos(rad)))), p.y + Math.sin(rad) * (r * 0.8 + (h / 2) * Math.abs(Math.sin(rad)))]);
      }
    }
    let best: { score: number; c: [number, number]; line: PlacedMark["line"] } | null = null;
    for (const c of cands) {
      const [cx, cy] = c;
      const box: Box = { x0: cx - w / 2 - 4, y0: cy - h / 2 - 4, x1: cx + w / 2 + 4, y1: cy + h / 2 + 4 };
      const dx = p.x - cx;
      const dy = p.y - cy;
      const len = Math.hypot(dx, dy) || 1;
      const line = {
        x1: cx + Math.max(-w / 2, Math.min(w / 2, dx)),
        y1: cy + Math.max(-h / 2, Math.min(h / 2, dy)),
        x2: p.x - (dx / len) * (sc.compact ? 20 : 30),
        y2: p.y - (dy / len) * (sc.compact ? 20 : 30),
      };
      let score = 0;
      for (const o of [...fixed, ...placed.map((b) => ({ ...b, kind: "pill" as const }))]) {
        // 이름 글자를 가리는 것이 가장 나쁘다
        score += overlap(box, o) * (o.kind === "label" ? 40 : 1);
        if (!((o.kind === "stop" || o.kind === "pill") && o.code === m.code)) score += segmentInside(line.x1, line.y1, line.x2, line.y2, o) * 300;
      }
      score += (Math.max(0, -box.x0) + Math.max(0, box.x1 - sc.width) + Math.max(0, minY - box.y0) + Math.max(0, box.y1 - (minY + sc.height))) * 1000;
      if (!best || score < best.score) best = { score, c, line };
      if (score === 0) break;
    }
    const [cx, cy] = best!.c;
    placed.push({ code: m.code, x0: cx - w / 2 - 4, y0: cy - h / 2 - 4, x1: cx + w / 2 + 4, y1: cy + h / 2 + 4 });
    return { cx, cy, w, h, line: best!.line };
  });
}
