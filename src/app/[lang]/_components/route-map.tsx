"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type * as Leaflet from "leaflet";

export interface MapStop {
  name: string;
  href: string;
  lat: number;
  lng: number;
}

export interface MapBus {
  key: number;
  x: number;
}

type LatLng = [number, number];

/** 정류장 인덱스 축 위치 x → 좌표 (정류장 사이 직선 보간) */
function pointAt(stops: MapStop[], x: number): LatLng {
  const i = Math.max(0, Math.min(stops.length - 1, Math.floor(x)));
  const j = Math.min(stops.length - 1, i + 1);
  const f = x - i;
  return [stops[i].lat + (stops[j].lat - stops[i].lat) * f, stops[i].lng + (stops[j].lng - stops[i].lng) * f];
}

function trailOf(stops: MapStop[], x: number): LatLng[] {
  const pts: LatLng[] = [];
  for (let i = 0; i <= Math.floor(x) && i < stops.length; i++) pts.push([stops[i].lat, stops[i].lng]);
  pts.push(pointAt(stops, x));
  return pts;
}

/**
 * 노선 지도. 정류장 순서대로 직선으로 잇는다 (실제 도로 경로 아님).
 * 같은 정류장을 두 번 지나면(순환·재정차) 마커 하나에 번호를 함께 적는다.
 */
export function RouteMap({ stops, buses, skipped, terminal, color, animMs, openMapLabel }: {
  stops: MapStop[];
  buses: MapBus[];
  /** 지금 운행 편이 서지 않는 정류장 인덱스 */
  skipped: Set<number>;
  terminal: Set<number>;
  color: string;
  animMs: number;
  /** 구글맵 링크 문구 */
  openMapLabel: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const state = useRef<{ L: typeof Leaflet; map: Leaflet.Map; dyn: Leaflet.LayerGroup; markers: Map<string, Leaflet.CircleMarker>; bus: Map<number, Leaflet.Marker> } | null>(null);

  // 지도·노선선·정류장 마커 (정류장 목록이 바뀔 때만)
  useEffect(() => {
    let cancelled = false;
    let map: Leaflet.Map | null = null;
    import("leaflet").then((L) => {
      if (cancelled || !box.current) return;
      map = L.map(box.current, { scrollWheelZoom: false, attributionControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      const line: LatLng[] = stops.map((s) => [s.lat, s.lng]);
      L.polyline(line, { color, weight: 4, opacity: 0.35 }).addTo(map);
      map.fitBounds(L.latLngBounds(line), { padding: [28, 28] });

      const markers = new Map<string, Leaflet.CircleMarker>();
      const byPlace = new Map<string, number[]>();
      stops.forEach((s, i) => {
        const k = `${s.lat},${s.lng}`;
        byPlace.set(k, [...(byPlace.get(k) ?? []), i]);
      });
      for (const [k, idx] of byPlace) {
        const s = stops[idx[0]];
        const m = L.circleMarker([s.lat, s.lng], { radius: 7, color, weight: 3, fillColor: "#fff", fillOpacity: 1 }).addTo(map);
        const label = `${idx.map((i) => i + 1).join("·")}. ${s.name}`;
        m.bindTooltip(label, { direction: "right", offset: [8, 0] });
        const a = document.createElement("a");
        a.href = s.href;
        a.textContent = label;
        a.style.fontWeight = "600";
        // 정류장 좌표만 구글맵으로 넘긴다 (새 창, 이용자 위치는 보내지 않음)
        const g = document.createElement("a");
        g.href = `https://www.google.com/maps/search/?api=1&query=${s.lat.toFixed(6)},${s.lng.toFixed(6)}`;
        g.target = "_blank";
        g.rel = "noopener noreferrer";
        g.textContent = `${openMapLabel} ↗`;
        g.style.cssText = "display:block;margin-top:6px;font-size:12px;color:#0f766e;text-decoration:underline";
        const box = document.createElement("div");
        box.append(a, g);
        m.bindPopup(box);
        markers.set(k, m);
      }
      state.current = { L, map, dyn: L.layerGroup().addTo(map), markers, bus: new Map() };
    });
    return () => {
      cancelled = true;
      map?.remove();
      state.current = null;
    };
  }, [stops, color, openMapLabel]);

  // 버스 위치·지나온 구간·미정차 표시 (매 tick)
  useEffect(() => {
    const st = state.current;
    if (!st) return;
    const { L, map, dyn, markers, bus } = st;
    dyn.clearLayers();
    stops.forEach((s, i) => {
      const m = markers.get(`${s.lat},${s.lng}`);
      if (!m) return;
      // 같은 장소의 다른 정차 번호가 서는 편이면 미정차로 보지 않는다
      const allSkipped = stops.every((o, j) => o.lat !== s.lat || o.lng !== s.lng || skipped.has(j));
      m.setStyle(allSkipped ? { color: "#64748b", fillColor: "#e2e8f0", dashArray: "3 3" } : { color, fillColor: terminal.has(i) ? "#fde68a" : "#fff", dashArray: undefined });
    });
    for (const b of buses) {
      L.polyline(trailOf(stops, b.x), { color, weight: 5, opacity: 0.9 }).addTo(dyn);
      const at = pointAt(stops, b.x);
      let mk = bus.get(b.key);
      if (!mk) {
        mk = L.marker(at, {
          icon: L.divIcon({ className: "", html: '<span class="bus-marker">🚌</span>', iconSize: [30, 30], iconAnchor: [15, 15] }),
          zIndexOffset: 1000,
        }).addTo(map);
        bus.set(b.key, mk);
      }
      const el = mk.getElement();
      if (el) el.style.transition = `transform ${animMs}ms linear`;
      mk.setLatLng(at);
    }
    for (const [k, mk] of bus) {
      if (!buses.some((b) => b.key === k)) {
        mk.remove();
        bus.delete(k);
      }
    }
  });

  return <div ref={box} className="relative z-0 h-80 w-full overflow-hidden rounded-lg border border-slate-200 sm:h-96" />;
}
