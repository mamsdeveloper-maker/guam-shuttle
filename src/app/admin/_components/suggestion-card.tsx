"use client";
import { ActionForm, Field, inputClass } from "./action-form";
import { OpButtons } from "./op-buttons";
import { dismissSuggestion, publishSuggestion } from "../_lib/actions";

export interface SuggestionDraft {
  title: string;
  content: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
}

/** 변경 감지로 만들어진 공지 제안 한 건: 초안을 고쳐서 게시하거나, 공지 없이 닫는다 */
export function SuggestionCard({
  id,
  kindLabel,
  shuttleName,
  updatedAt,
  count,
  drafts,
  canWrite,
}: {
  id: string;
  kindLabel: string;
  shuttleName: string;
  updatedAt: string;
  count: number;
  drafts: { ko: SuggestionDraft; en: SuggestionDraft; ja: SuggestionDraft } | null;
  canWrite: boolean;
}) {
  return (
    <li className="rounded-lg border border-amber-300 bg-amber-50 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-amber-200 px-2 py-1 text-xs font-semibold text-amber-900">{kindLabel}</span>
        <span className="font-medium">{shuttleName}</span>
        <span className="text-xs text-slate-600">변경 {count}건 · 마지막 {updatedAt}</span>
      </div>
      {!drafts ? (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-sm text-slate-700">실제로 달라진 내용이 없습니다(되돌려진 변경). 공지가 필요하지 않습니다.</p>
          {canWrite && <OpButtons action={dismissSuggestion} fields={{ id }} ops={[{ op: "dismiss", label: "닫기" }]} />}
        </div>
      ) : canWrite ? (
        <div className="mt-3 flex flex-col gap-3">
          <ActionForm action={publishSuggestion} submitLabel="이 내용으로 공지 게시">
            <input type="hidden" name="id" value={id} />
            <Field label="제목 (한국어)"><input name="title" required defaultValue={drafts.ko.title} className={inputClass} /></Field>
            <Field label="내용 (한국어)"><textarea name="content" required rows={6} defaultValue={drafts.ko.content} className={`${inputClass} py-2`} /></Field>
            <div className="flex flex-wrap gap-3">
              <Field label="중요도">
                <select name="severity" defaultValue={drafts.ko.severity} className={inputClass}>
                  <option value="INFO">안내</option>
                  <option value="WARNING">주의</option>
                  <option value="CRITICAL">긴급</option>
                </select>
              </Field>
              <Field label="게시 시작 (괌 시각, 비우면 지금)"><input name="publish_at" type="datetime-local" className={inputClass} /></Field>
              <Field label="게시 종료 (괌 시각, 비우면 계속)"><input name="expire_at" type="datetime-local" className={inputClass} /></Field>
            </div>
            <details className="rounded-md border border-slate-300 bg-white p-3">
              <summary className="cursor-pointer text-sm font-medium">영어·일본어 번역 초안 (게시와 함께 저장, 번역 화면에서 검토)</summary>
              <div className="mt-3 flex flex-col gap-3">
                <Field label="제목 (English)"><input name="title_en" defaultValue={drafts.en.title} className={inputClass} /></Field>
                <Field label="내용 (English)"><textarea name="content_en" rows={5} defaultValue={drafts.en.content} className={`${inputClass} py-2`} /></Field>
                <Field label="제목 (日本語)"><input name="title_ja" defaultValue={drafts.ja.title} className={inputClass} /></Field>
                <Field label="내용 (日本語)"><textarea name="content_ja" rows={5} defaultValue={drafts.ja.content} className={`${inputClass} py-2`} /></Field>
              </div>
            </details>
          </ActionForm>
          <OpButtons
            action={dismissSuggestion}
            fields={{ id }}
            ops={[{ op: "dismiss", label: "공지 불필요 (닫기)", danger: true, confirm: "공지 없이 이 제안을 닫을까요?" }]}
          />
        </div>
      ) : (
        <pre className="mt-3 whitespace-pre-wrap text-sm">{drafts.ko.title + "\n\n" + drafts.ko.content}</pre>
      )}
    </li>
  );
}
