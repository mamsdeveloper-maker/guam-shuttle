import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { ActionForm, Field, inputClass } from "../_components/action-form";
import { DatasetBadge, StatusBadge } from "../_components/verification-form";
import { createRoute } from "../_lib/actions";
import { PATTERN_LABELS } from "../_lib/labels";


export default function RoutesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">불러오는 중…</p>}>
      <Routes />
    </Suspense>
  );
}

async function Routes() {
  const { db, role } = await requireAdmin();
  const [{ data: routes }, { data: shuttles }] = await Promise.all([
    db.from("route").select("id, code, name, route_pattern, dataset, verification_status, shuttle(name)").order("code"),
    db.from("shuttle").select("id, code, name").order("code"),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold">노선</h1>
      <p className="text-sm text-slate-600">
        노선 → 방향(예: 상행·하행) → 정차 순서로 등록합니다. 정차는 정류장의 <strong>승하차 지점</strong>을 골라 추가하므로, 먼저 정류장에 지점을 등록하세요.
      </p>

      <section className="rounded-xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold">노선 목록</h2>
        {routes?.length ? (
          <ul className="flex flex-col divide-y divide-slate-100">
            {routes.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/routes/${r.id}`} className="flex min-h-11 flex-wrap items-center gap-2 py-2 hover:bg-slate-50">
                  <span className="font-medium">{r.name}</span>
                  <span className="text-xs text-slate-500">{r.code} · {(r.shuttle as unknown as { name: string } | null)?.name} · {PATTERN_LABELS[r.route_pattern as keyof typeof PATTERN_LABELS]}</span>
                  <StatusBadge status={r.verification_status} />
                  <DatasetBadge dataset={r.dataset} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">등록된 노선이 없습니다.</p>
        )}
      </section>

      {role === "ADMIN" && (
        <section className="rounded-xl bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-semibold">노선 추가</h2>
          {shuttles?.length ? (
            <ActionForm action={createRoute} submitLabel="추가 후 상세로 이동" className="grid gap-3 md:grid-cols-2">
              <Field label="셔틀">
                <select name="shuttle_id" required className={inputClass}>
                  {shuttles.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                </select>
              </Field>
              <Field label="노선 코드"><input name="code" required placeholder="예: ROUTE-1" className={inputClass} /></Field>
              <Field label="노선 이름 (한국어 원문)"><input name="name" required className={inputClass} /></Field>
              <Field label="운행 형태">
                <select name="route_pattern" required defaultValue="ROUND_TRIP" className={inputClass}>
                  {Object.entries(PATTERN_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
              <Field label="설명"><input name="description" className={inputClass} /></Field>
              <p className="self-end text-xs text-slate-500">데이터 구분(테스트/실데이터)은 셔틀을 따릅니다.</p>
            </ActionForm>
          ) : (
            <p className="text-sm text-slate-500">먼저 셔틀을 추가하세요.</p>
          )}
        </section>
      )}
    </div>
  );
}
