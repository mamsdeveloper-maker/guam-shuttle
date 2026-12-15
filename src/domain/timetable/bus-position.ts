/**
 * 시간표 기준 "지금 버스가 있을 법한 위치" 계산 (실시간 GPS 아님).
 * 정차 시각 사이를 선형 보간해 정류장 인덱스 축 위의 실수 위치로 돌려준다.
 */

export interface BusPosition {
  /** 운행편 번호 (trips 배열 인덱스) */
  trip: number;
  /** 정류장 인덱스 축 위치. 2.5 = 3번째와 4번째 정류장 중간 */
  x: number;
  /** 정류장에 서 있는 중이면 그 정류장 인덱스 */
  atStop: number | null;
  /** 주행 중인 구간: 출발·도착 정류장 인덱스와 진행률(0~1). 정차 중이면 from=to */
  from: number;
  to: number;
  p: number;
}

/** nowMin: 서비스일 0시부터 경과 분(초 단위 소수 가능). 운행 중인 편마다 위치 하나 */
export function locateBuses(trips: (number | null)[][], nowMin: number): BusPosition[] {
  const out: BusPosition[] = [];
  trips.forEach((times, trip) => {
    const stops = times.flatMap((t, i) => (t === null ? [] : [{ i, t }]));
    if (stops.length === 0) return;
    if (nowMin < stops[0].t || nowMin > stops[stops.length - 1].t) return;
    for (let k = 0; k < stops.length; k++) {
      const a = stops[k];
      if (nowMin < a.t + 1 && nowMin >= a.t) {
        out.push({ trip, x: a.i, atStop: a.i, from: a.i, to: a.i, p: 0 });
        return;
      }
      const b = stops[k + 1];
      if (b && nowMin >= a.t + 1 && nowMin < b.t) {
        // 정차 1분 뒤 출발해 다음 정류장 도착 시각에 닿는다
        const p = (nowMin - (a.t + 1)) / Math.max(b.t - (a.t + 1), 1e-9);
        out.push({ trip, x: a.i + p * (b.i - a.i), atStop: null, from: a.i, to: b.i, p });
        return;
      }
    }
    const last = stops[stops.length - 1];
    out.push({ trip, x: last.i, atStop: last.i, from: last.i, to: last.i, p: 0 });
  });
  return out;
}

/** now 이후 가장 이른 첫 출발 시각 (없으면 null) */
export function nextDeparture(trips: (number | null)[][], nowMin: number): number | null {
  let best: number | null = null;
  for (const times of trips) {
    const first = times.find((t) => t !== null) ?? null;
    if (first !== null && first > nowMin && (best === null || first < best)) best = first;
  }
  return best;
}
