"use client";
import { ActionForm, inputClass } from "./action-form";
import { changeVerification } from "../_lib/actions";

const LABELS: Record<string, string> = {
  UNVERIFIED: "미검증",
  SOURCE_CHECKED: "출처 확인",
  FIELD_VERIFIED: "현장 검증",
  OUTDATED: "재확인 필요",
  REJECTED: "사용 안 함",
};

export function VerificationForm({ table, id, current }: { table: string; id: string; current: string }) {
  return (
    <ActionForm action={changeVerification} submitLabel="상태 변경" className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={id} />
      <select name="status" defaultValue={current} className={inputClass} aria-label="검증 상태">
        {Object.entries(LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <input name="note" placeholder="근거 (출처·현장 확인 내용)" className={`${inputClass} min-w-56 flex-1`} aria-label="검증 근거" />
    </ActionForm>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "FIELD_VERIFIED" || status === "SOURCE_CHECKED"
      ? "bg-teal-100 text-teal-800"
      : status === "REJECTED"
        ? "bg-slate-200 text-slate-600"
        : "bg-amber-100 text-amber-800";
  return <span className={`rounded px-2 py-1 text-xs ${tone}`}>{LABELS[status] ?? status}</span>;
}

export function DatasetBadge({ dataset }: { dataset: string }) {
  return dataset === "PROD"
    ? <span className="rounded bg-blue-100 px-2 py-1 text-xs text-blue-800">실데이터</span>
    : <span className="rounded bg-slate-200 px-2 py-1 text-xs text-slate-700">테스트</span>;
}
