import { describe, expect, it } from "vitest";
import { GRS_MALL } from "./grs-mall";
import { DONKI_FREE } from "./donki-free";
import { obstacles, placeMarks, textWidth, type Box } from "./mark-layout";
import type { Schematic } from "./types";

const NAMES: Record<string, string> = {
  "GRS-04": "Dusit Place", "GRS-08": "Pacific Islands Club (PIC)", "GRS-13": "Guam Premier Outlets", "GRS-21": "JP Superstore",
  "GRS-22": "Micronesia Mall", "GRS-25": "Kmart", "GRS-26": "Village of DONKI", "VOD-00": "Village of DONKI",
  "VOD-01": "Hotel Nikko Guam", "VOD-02": "The Tsubaki Tower", "VOD-03": "Lotte Hotel Guam", "VOD-04": "Westin Resort Guam",
  "VOD-06": "Hyatt Regency Guam", "VOD-07": "Tumon Bay Center", "VOD-08": "Holiday Resort Guam", "VOD-09": "Pacific Islands Club (PIC)", "VOD-10": "Hilton Guam",
};
const hits = (a: Box, b: Box) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1;

describe.each([["GRS-MALL", GRS_MALL], ["DONKI-FREE", DONKI_FREE]] as [string, Schematic][])("승차·하차 말풍선 배치 (%s)", (_n, sc) => {
  const names = new Map(Object.keys(sc.stops).map((c) => [c, NAMES[c] ?? c]));
  const codes = Object.keys(sc.stops);

  it("모든 정류장에서 승차+하차 말풍선이 이름·원과 겹치지 않는다", () => {
    for (const code of codes) {
      const placed = placeMarks(sc, names, [{ code, text: "승차 12:15" }, { code, text: "하차 12:25" }]);
      const others = obstacles(sc, names);
      for (const m of placed) {
        expect(m, code).not.toBeNull();
        const box: Box = { x0: m!.cx - m!.w / 2, y0: m!.cy - m!.h / 2, x1: m!.cx + m!.w / 2, y1: m!.cy + m!.h / 2 };
        expect(others.filter((o) => hits(box, o)), `${code} 말풍선이 겹침`).toEqual([]);
      }
      // 정류장에 잇는 선이 이름 글자나 다른 정류장 원을 지나지 않는다
      for (const m of placed) {
        const { x1, y1, x2, y2 } = m!.line;
        for (let i = 0; i <= 40; i++) {
          const x = x1 + ((x2 - x1) * i) / 40;
          const y = y1 + ((y2 - y1) * i) / 40;
          const crossed = others.filter((o) => !(o.kind === "stop" && o.code === code) && x > o.x0 + 2 && x < o.x1 - 2 && y > o.y0 + 2 && y < o.y1 - 2);
          expect(crossed.map((o) => `${o.code}:${o.kind}`), `${code} 연결선이 지나감`).toEqual([]);
        }
      }
      const [a, b] = placed;
      expect(hits({ x0: a!.cx - a!.w / 2, y0: a!.cy - 20, x1: a!.cx + a!.w / 2, y1: a!.cy + 20 }, { x0: b!.cx - b!.w / 2, y0: b!.cy - 20, x1: b!.cx + b!.w / 2, y1: b!.cy + 20 }), `${code} 두 말풍선이 겹침`).toBe(false);
    }
  });

  it("한 일정의 여러 정류장 말풍선도 서로 겹치지 않는다", () => {
    const marks = codes.flatMap((code) => [{ code, text: "승차 12:15" }]);
    const placed = placeMarks(sc, names, marks);
    const boxes = placed.map((m) => ({ x0: m!.cx - m!.w / 2, y0: m!.cy - 20, x1: m!.cx + m!.w / 2, y1: m!.cy + 20 }));
    // 인접 정류장끼리 몰려 있어도 최소한 이름과는 겹치지 않아야 한다
    const labels = obstacles(sc, names);
    boxes.forEach((b, i) => expect(labels.filter((o) => hits(b, o)), codes[i]).toEqual([]));
  });
});

it("한글·일본어는 라틴 글자보다 넓게 계산한다", () => {
  expect(textWidth("駐車場", 28)).toBeGreaterThan(textWidth("abc", 28));
});

import { combinedSchematic } from "./combined";

describe("전체 경로 지도 (쇼핑몰+돈키 겹침)", () => {
  // 같은 장소 정류장 묶음
  const placeOf = (c: string) => ({ "GRS-26": "VOD-00", "VOD-09": "GRS-08" } as Record<string, string>)[c] ?? c;
  const sc = combinedSchematic(5, new Map(Object.entries(NAMES).map(([k, v]) => [k, v === "Pacific Islands Club (PIC)" ? "Pacific Islands Club" : k === "GRS-26" ? "Village of DONKI" : v])), placeOf);

  it("두 노선의 정류장이 모두 들어 있고 같은 장소는 이름을 한 번만 쓴다", () => {
    expect(Object.keys(sc.stops).sort()).toEqual([...Object.keys(GRS_MALL.stops), ...Object.keys(DONKI_FREE.stops)].filter((c, i, a) => a.indexOf(c) === i).sort());
    const labelled = Object.entries(sc.stops).filter(([, p]) => !p.hideLabel).map(([c]) => placeOf(c));
    expect(new Set(labelled).size).toBe(labelled.length);
  });

  it("정류장 이름끼리, 이름과 정류장 원이 겹치지 않는다", () => {
    const nm = new Map(Object.keys(sc.stops).map((c) => [c, NAMES[c] ?? c]));
    const obs = obstacles(sc, nm);
    const labels = obs.filter((o) => o.kind === "label");
    labels.forEach((a, i) => {
      labels.slice(i + 1).forEach((b) => expect(hits(a, b), `${a.code} ↔ ${b.code} 이름 겹침`).toBe(false));
      obs.filter((o) => o.kind === "stop" && o.code !== a.code).forEach((c) => expect(hits(a, { x0: c.x0 + 6, y0: c.y0 + 6, x1: c.x1 - 6, y1: c.y1 - 6 }), `${a.code} 이름이 ${c.code} 원과 겹침`).toBe(false));
    });
  });

  it("모든 정류장에서 말풍선 하나는 이름·원과 겹치지 않고, 둘이 붙어도 이름은 가리지 않는다", () => {
    const nm = new Map(Object.keys(sc.stops).map((c) => [c, NAMES[c] ?? c]));
    const obs = obstacles(sc, nm);
    const boxOf = (m: NonNullable<ReturnType<typeof placeMarks>[number]>) => ({ x0: m.cx - m.w / 2, y0: m.cy - 20, x1: m.cx + m.w / 2, y1: m.cy + 20 });
    for (const code of Object.keys(sc.stops)) {
      const [one] = placeMarks(sc, nm, [{ code, text: "하차 12:25" }]);
      expect(obs.filter((o) => hits(boxOf(one!), o)).map((o) => `${o.code}:${o.kind}`), `${code} 하나`).toEqual([]);
      for (const m of placeMarks(sc, nm, [{ code, text: "하차 12:25" }, { code, text: "도보 2분" }])) {
        expect(obs.filter((o) => o.kind === "label" && hits(boxOf(m!), o)).map((o) => o.code), `${code} 둘`).toEqual([]);
      }
    }
  });
});
