import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { ActionForm, Field, inputClass } from "../_components/action-form";
import { DatasetBadge, StatusBadge } from "../_components/verification-form";
import { createStop } from "../_lib/actions";

export default function StopsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">불러오는 중…</p>}>
      <Stops />
    </Suspense>
  );
}

async function Stops() {
  const { db, role } = await requireAdmin();
  const { data: stops } = await db.from("stop_admin_v").select("id, code, name, dataset, verification_status").order("code");

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold">정류장·승하차 지점</h1>
      <p className="text-sm text-slate-600">
        정류장 좌표는 <strong>대표 좌표</strong>(호텔·건물)입니다. 실제로 타고 내리는 위치는 정류장 상세에서 <strong>승하차 지점</strong>으로 따로 등록합니다.
      </p>

      <section className="rounded-xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold">정류장 목록</h2>
        {stops?.length ? (
          <ul className="flex flex-col divide-y divide-slate-100">
            {stops.map((s) => (
              <li key={s.id}>
                <Link href={`/admin/stops/${s.id}`} className="flex min-h-11 flex-wrap items-center gap-2 py-2 hover:bg-slate-50">
                  <span className="font-medium">{s.name}</span>
                  <span className="text-xs text-slate-500">{s.code}</span>
                  <StatusBadge status={s.verification_status} />
                  <DatasetBadge dataset={s.dataset} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">등록된 정류장이 없습니다.</p>
        )}
      </section>

      {role === "ADMIN" && (
        <section className="rounded-xl bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-semibold">정류장 추가</h2>
          <ActionForm action={createStop} submitLabel="추가 후 상세로 이동" className="grid gap-3 md:grid-cols-2">
            <Field label="코드"><input name="code" required className={inputClass} /></Field>
            <Field label="이름 (한국어 원문)"><input name="name" required className={inputClass} /></Field>
            <Field label="대표 좌표 위도"><input name="lat" inputMode="decimal" required className={inputClass} placeholder="13.5" /></Field>
            <Field label="대표 좌표 경도"><input name="lng" inputMode="decimal" required className={inputClass} placeholder="144.8" /></Field>
            <Field label="위치 설명"><input name="location_description" className={inputClass} /></Field>
            <Field label="데이터 구분">
              <select name="dataset" defaultValue="TEST" className={inputClass}>
                <option value="TEST">테스트</option>
                <option value="PROD">실데이터 (공식 자료·현장 확인분만)</option>
              </select>
            </Field>
          </ActionForm>
        </section>
      )}
    </div>
  );
}
