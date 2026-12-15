import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { ActionForm, Field, inputClass } from "../../_components/action-form";
import { RouteStopControls } from "../../_components/route-stop-controls";
import { DatasetBadge, StatusBadge, VerificationForm } from "../../_components/verification-form";
import { addRouteStop, createDirection } from "../../_lib/actions";
import { PATTERN_LABELS, POINT_LABELS } from "../../_lib/labels";

type PointOption = { id: string; stop_id: string; point_type: keyof typeof POINT_LABELS; description: string | null; stop: { code: string; name: string } };

export default function RouteDetailPage({ params }: PageProps<"/admin/routes/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">불러오는 중…</p>}>
      <RouteDetail params={params} />
    </Suspense>
  );
}

function pointLabel(p: PointOption) {
  return `${p.stop.name} (${p.stop.code}) · ${POINT_LABELS[p.point_type]}${p.description ? ` · ${p.description}` : ""}`;
}

async function RouteDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, role } = await requireAdmin();
  const { data: route } = await db
    .from("route")
    .select("id, code, name, route_pattern, description, dataset, verification_status, shuttle(name, code)")
    .eq("id", id)
    .maybeSingle();
  if (!route) notFound();

  const [{ data: directions }, { data: pointRows }] = await Promise.all([
    db.from("route_direction").select("id, name, headsign, gtfs_direction_id, verification_status").eq("route_id", id).order("created_at"),
    db.from("stop_point").select("id, stop_id, point_type, description, stop(code, name)").eq("dataset", route.dataset),
  ]);
  const points = ((pointRows ?? []) as unknown as PointOption[]).sort((a, b) => pointLabel(a).localeCompare(pointLabel(b), "ko"));
  const pointById = new Map(points.map((p) => [p.id, p]));
  const directionIds = (directions ?? []).map((d) => d.id);
  const { data: stops } = directionIds.length
    ? await db
        .from("route_stop")
        .select("id, direction_id, sequence, boarding_point_id, alighting_point_id, verification_status, stop(code, name)")
        .in("direction_id", directionIds)
        .order("sequence")
    : { data: [] };
  const canWrite = role === "ADMIN";
  const shuttle = route.shuttle as unknown as { name: string; code: string } | null;
  const boardingOptions = points.filter((p) => p.point_type !== "ALIGHTING");
  const alightingOptions = points.filter((p) => p.point_type !== "BOARDING");

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/routes" className="text-sm text-teal-700">← 노선 목록</Link>
      <section className="rounded-xl bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold">{route.name}</h1>
          <span className="text-sm text-slate-500">{route.code} · {shuttle?.name} · {PATTERN_LABELS[route.route_pattern as keyof typeof PATTERN_LABELS]}</span>
          <StatusBadge status={route.verification_status} />
          <DatasetBadge dataset={route.dataset} />
        </div>
        {route.description && <p className="mt-1 text-sm text-slate-600">{route.description}</p>}
        {canWrite && <div className="mt-3"><VerificationForm table="route" id={route.id} current={route.verification_status} /></div>}
      </section>

      {(directions ?? []).map((d) => {
        const list = (stops ?? []).filter((s) => s.direction_id === d.id);
        return (
          <section key={d.id} className="rounded-xl bg-white p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">방향: {d.name}</h2>
              {d.headsign && <span className="text-sm text-slate-500">행선지 표시: {d.headsign}</span>}
              <StatusBadge status={d.verification_status} />
            </div>
            {canWrite && <div className="mb-3"><VerificationForm table="route_direction" id={d.id} current={d.verification_status} /></div>}

            {list.length ? (
              <ol className="flex flex-col divide-y divide-slate-100">
                {list.map((s, i) => {
                  const stop = s.stop as unknown as { code: string; name: string } | null;
                  const b = s.boarding_point_id ? pointById.get(s.boarding_point_id) : null;
                  const a = s.alighting_point_id ? pointById.get(s.alighting_point_id) : null;
                  return (
                    <li key={s.id} className="flex flex-col gap-2 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-700 text-sm font-bold text-white">{s.sequence}</span>
                        <span className="font-medium">{stop?.name}</span>
                        <span className="text-xs text-slate-500">{stop?.code}</span>
                        <StatusBadge status={s.verification_status} />
                      </div>
                      <p className="text-sm text-slate-600">
                        승차: {b ? (b.description ?? POINT_LABELS[b.point_type]) : <span className="text-amber-800">불가</span>}
                        {" · "}
                        하차: {a ? (a.description ?? POINT_LABELS[a.point_type]) : <span className="text-amber-800">불가</span>}
                      </p>
                      {canWrite && (
                        <div className="flex flex-wrap items-end gap-3">
                          <RouteStopControls directionId={d.id} id={s.id} isFirst={i === 0} isLast={i === list.length - 1} />
                          <VerificationForm table="route_stop" id={s.id} current={s.verification_status} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="text-sm text-slate-500">정차가 없습니다.</p>
            )}

            {canWrite && (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <h3 className="mb-2 text-sm font-semibold">정차 추가 (맨 뒤에 붙습니다)</h3>
                {points.length ? (
                  <ActionForm action={addRouteStop} submitLabel="정차 추가" className="grid gap-3 md:grid-cols-2">
                    <input type="hidden" name="direction_id" value={d.id} />
                    <Field label="승차 지점">
                      <select name="boarding_point_id" className={inputClass} defaultValue="">
                        <option value="">승차 불가 (하차만)</option>
                        {boardingOptions.map((p) => <option key={p.id} value={p.id}>{pointLabel(p)}</option>)}
                      </select>
                    </Field>
                    <Field label="하차 지점">
                      <select name="alighting_point_id" className={inputClass} defaultValue="">
                        <option value="">하차 불가 (승차만)</option>
                        {alightingOptions.map((p) => <option key={p.id} value={p.id}>{pointLabel(p)}</option>)}
                      </select>
                    </Field>
                    <p className="text-xs text-slate-500 md:col-span-2">승차와 하차를 모두 고르면 같은 정류장의 지점이어야 합니다. 승하차 겸용 지점은 양쪽에 같은 지점을 고르세요.</p>
                  </ActionForm>
                ) : (
                  <p className="text-sm text-amber-800">
                    이 노선과 같은 데이터 구분({route.dataset === "PROD" ? "실데이터" : "테스트"})의 승하차 지점이 없습니다. 정류장 화면에서 지점을 먼저 등록하세요.
                  </p>
                )}
              </div>
            )}
          </section>
        );
      })}

      {canWrite && (
        <section className="rounded-xl bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-semibold">방향 추가</h2>
          <ActionForm action={createDirection} submitLabel="방향 추가" className="grid gap-3 md:grid-cols-2">
            <input type="hidden" name="route_id" value={route.id} />
            <Field label="방향 이름 (예: 상행, 시계방향)"><input name="name" required className={inputClass} /></Field>
            <Field label="행선지 표시 (차량 앞 표시)"><input name="headsign" className={inputClass} /></Field>
            <Field label="GTFS 방향 번호">
              <select name="gtfs_direction_id" className={inputClass} defaultValue="">
                <option value="">지정 안 함</option>
                <option value="0">0</option>
                <option value="1">1</option>
              </select>
            </Field>
          </ActionForm>
        </section>
      )}
    </div>
  );
}
