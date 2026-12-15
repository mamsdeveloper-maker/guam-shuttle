import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { ActionForm, Field, inputClass } from "../_components/action-form";
import { DatasetBadge, StatusBadge, VerificationForm } from "../_components/verification-form";
import { createOperator, createShuttle } from "../_lib/actions";

export default function ShuttlesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">불러오는 중…</p>}>
      <Shuttles />
    </Suspense>
  );
}

function DatasetSelect() {
  return (
    <Field label="데이터 구분">
      <select name="dataset" defaultValue="TEST" className={inputClass}>
        <option value="TEST">테스트</option>
        <option value="PROD">실데이터 (공식 자료·현장 확인분만)</option>
      </select>
    </Field>
  );
}

async function Shuttles() {
  const { db, role } = await requireAdmin();
  const [operators, shuttles] = await Promise.all([
    db.from("operator").select("id, code, name, dataset").order("code"),
    db.from("shuttle").select("id, code, name, color_hex, is_active, dataset, verification_status, operator_id").order("code"),
  ]);
  const canWrite = role === "ADMIN";

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold">운영사·셔틀</h1>

      <section className="rounded-xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold">셔틀 목록</h2>
        {shuttles.data?.length ? (
          <ul className="flex flex-col divide-y divide-slate-100">
            {shuttles.data.map((s) => (
              <li key={s.id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span aria-hidden className="h-4 w-4 rounded-full" style={{ background: s.color_hex ?? "#94a3b8" }} />
                  <span className="font-medium">{s.name}</span>
                  <span className="text-xs text-slate-500">{s.code}</span>
                  <StatusBadge status={s.verification_status} />
                  <DatasetBadge dataset={s.dataset} />
                  {!s.is_active && <span className="text-xs text-slate-500">(비노출)</span>}
                </div>
                {canWrite && <VerificationForm table="shuttle" id={s.id} current={s.verification_status} />}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">등록된 셔틀이 없습니다.</p>
        )}
      </section>

      {canWrite && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 font-semibold">운영사 추가</h2>
            <ActionForm action={createOperator} submitLabel="추가">
              <Field label="코드"><input name="code" required className={inputClass} placeholder="예: OPERATOR-1" /></Field>
              <Field label="이름"><input name="name" required className={inputClass} /></Field>
              <Field label="공식 웹사이트"><input name="website_url" type="url" className={inputClass} /></Field>
              <DatasetSelect />
            </ActionForm>
          </section>

          <section className="rounded-xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 font-semibold">셔틀 추가</h2>
            {operators.data?.length ? (
              <ActionForm action={createShuttle} submitLabel="추가">
                <Field label="운영사">
                  <select name="operator_id" required className={inputClass}>
                    {operators.data.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
                  </select>
                </Field>
                <Field label="코드"><input name="code" required className={inputClass} /></Field>
                <Field label="이름 (한국어 원문)"><input name="name" required className={inputClass} /></Field>
                <Field label="지도 색상"><input name="color_hex" placeholder="#0F766E" className={inputClass} /></Field>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" /> 사용자 화면에 노출</label>
                <DatasetSelect />
              </ActionForm>
            ) : (
              <p className="text-sm text-slate-500">먼저 운영사를 추가하세요.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
