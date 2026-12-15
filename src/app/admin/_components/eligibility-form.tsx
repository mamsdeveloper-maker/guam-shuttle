"use client";
import { ActionForm, Field, inputClass } from "./action-form";
import { OpButtons } from "./op-buttons";
import { saveEligibility } from "../_lib/actions";

export const ELIGIBILITY_LABELS: Record<string, string> = { JCB_CARD: "JCB 카드 무료 탑승" };

export function EligibilityForm({
  row,
  shuttles,
}: {
  row?: { id: string; condition_type: string; is_promotion: boolean; description: string; effective_from: string; effective_to: string | null };
  shuttles?: { id: string; name: string }[];
}) {
  return (
    <div className="flex flex-col gap-2">
      <ActionForm action={saveEligibility} submitLabel={row ? "저장" : "추가"}>
        {row && <input type="hidden" name="id" value={row.id} />}
        <div className="flex flex-wrap gap-3">
          {shuttles && (
            <Field label="셔틀">
              <select name="shuttle_id" required className={inputClass}>
                {shuttles.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
          )}
          <Field label="혜택 종류">
            <select name="condition_type" defaultValue={row?.condition_type ?? "JCB_CARD"} className={inputClass}>
              {Object.entries(ELIGIBILITY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="시작일"><input name="effective_from" type="date" required defaultValue={row?.effective_from} className={inputClass} /></Field>
          <Field label="종료일 (비우면 기한 없음)"><input name="effective_to" type="date" defaultValue={row?.effective_to ?? ""} className={inputClass} /></Field>
        </div>
        <Field label="설명 (내부 메모)"><input name="description" required defaultValue={row?.description} className={inputClass} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_promotion" defaultChecked={row?.is_promotion ?? true} /> 기간 한정 프로모션</label>
      </ActionForm>
      {row && (
        <OpButtons action={saveEligibility} fields={{ id: row.id }} ops={[{ op: "delete", label: "삭제", danger: true, confirm: "이 혜택 정보를 지울까요? 사용자 화면에서 사라집니다." }]} />
      )}
    </div>
  );
}
