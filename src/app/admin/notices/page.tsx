import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { formatGuamDateTime } from "@/domain/time/guam-time";
import { ActionForm, Field, inputClass } from "../_components/action-form";
import { OpButtons } from "../_components/op-buttons";
import { DatasetBadge } from "../_components/verification-form";
import { changeNotice, createNotice } from "../_lib/actions";
import { SuggestionCard } from "../_components/suggestion-card";
import { draftNoticeAll, KIND_LABELS, type RawChange, type SuggestionKind } from "@/domain/admin/notice-suggestion";

const SEVERITY = {
  INFO: { label: "안내", tone: "bg-slate-100 text-slate-700" },
  WARNING: { label: "주의", tone: "bg-amber-100 text-amber-800" },
  CRITICAL: { label: "긴급", tone: "bg-red-100 text-red-800" },
} as const;

/** 요청 시점 (connection() 이후 호출되므로 요청마다 다시 계산된다) */
function requestTime(): number {
  return Date.now();
}

function noticeStateAt(now: number) {
  return (n: { publish_at: string; expire_at: string | null }) =>
    new Date(n.publish_at).getTime() > now ? "예정" : n.expire_at && new Date(n.expire_at).getTime() <= now ? "종료" : "게시 중";
}

export default function NoticesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">불러오는 중…</p>}>
      <Notices />
    </Suspense>
  );
}

async function Notices() {
  await connection();
  const { db, role } = await requireAdmin();
  const canWrite = role === "ADMIN";
  const [{ data: notices }, { data: shuttles }, { data: suggestions }] = await Promise.all([
    db.from("notice").select("id, title, content, severity, publish_at, expire_at, dataset, shuttle(name)").order("publish_at", { ascending: false }),
    db.from("shuttle").select("id, code, name").order("code"),
    db.from("notice_suggestion").select("id, kind, changes, updated_at, shuttle(name)").eq("status", "PENDING").order("updated_at", { ascending: false }),
  ]);
  const stateOf = noticeStateAt(requestTime());

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold">공지</h1>
      <p className="text-sm text-slate-600">
        시각은 모두 <strong>괌 현지 시각</strong>입니다. 실데이터 공지는 게시 시작~종료 사이에만 사용자 화면에 보입니다.
        다른 언어 번역은 <Link href="/admin/translations?type=notice" className="text-teal-700 underline">번역</Link> 화면에서 입력합니다.
      </p>

      <section aria-labelledby="sug-h" className="rounded-xl bg-white p-4 shadow-sm">
        <h2 id="sug-h" className="mb-1 font-semibold">공지 제안 {suggestions?.length ? `(${suggestions.length})` : ""}</h2>
        <p className="mb-3 text-sm text-slate-600">
          노선(정차), 운행·이용 기간, 운행 요일, 예외일, 혜택이 바뀌면 자동으로 쌓입니다. 사용자에게는 보이지 않으며, 검토해서 게시하거나 닫으면 됩니다.
        </p>
        {suggestions?.length ? (
          <ul className="flex flex-col gap-3">
            {suggestions.map((s) => {
              const shuttleName = (s.shuttle as unknown as { name: string } | null)?.name ?? "";
              return (
                <SuggestionCard
                  key={s.id}
                  id={s.id}
                  kindLabel={KIND_LABELS[s.kind as SuggestionKind]}
                  shuttleName={shuttleName}
                  updatedAt={formatGuamDateTime(new Date(s.updated_at))}
                  count={(s.changes as RawChange[]).length}
                  drafts={draftNoticeAll(s.kind as SuggestionKind, s.changes as RawChange[], shuttleName)}
                  canWrite={canWrite}
                />
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">검토할 변경이 없습니다.</p>
        )}
      </section>

      <section className="rounded-xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold">공지 목록</h2>
        {notices?.length ? (
          <ul className="flex flex-col divide-y divide-slate-100">
            {notices.map((n) => {
              const sev = SEVERITY[n.severity as keyof typeof SEVERITY];
              const state = stateOf(n);
              return (
                <li key={n.id} className="flex flex-col gap-2 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded px-2 py-1 text-xs ${sev.tone}`}>{sev.label}</span>
                    <span className="font-medium">{n.title}</span>
                    <span className={`rounded px-2 py-1 text-xs ${state === "게시 중" ? "bg-teal-100 text-teal-800" : "bg-slate-100 text-slate-600"}`}>{state}</span>
                    <DatasetBadge dataset={n.dataset} />
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-slate-700">{n.content}</p>
                  <p className="text-xs text-slate-500">
                    {(n.shuttle as unknown as { name: string } | null)?.name ?? "전체"} · {formatGuamDateTime(new Date(n.publish_at))} ~ {n.expire_at ? formatGuamDateTime(new Date(n.expire_at)) : "종료 없음"}
                  </p>
                  {canWrite && (
                    <OpButtons
                      action={changeNotice}
                      fields={{ id: n.id }}
                      ops={[
                        { op: "expire", label: "지금 내리기", danger: true, disabled: state === "종료", confirm: "이 공지를 지금 내릴까요?" },
                        { op: "delete", label: "삭제", danger: true, confirm: "공지와 번역을 지울까요? 되돌릴 수 없습니다." },
                      ]}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">등록된 공지가 없습니다.</p>
        )}
      </section>

      {canWrite && (
        <section className="rounded-xl bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-semibold">공지 추가</h2>
          <ActionForm action={createNotice} submitLabel="등록" className="grid gap-3 md:grid-cols-2">
            <Field label="제목 (한국어 원문)"><input name="title" required maxLength={200} className={inputClass} /></Field>
            <Field label="중요도">
              <select name="severity" defaultValue="INFO" className={inputClass}>
                {Object.entries(SEVERITY).map(([v, s]) => <option key={v} value={v}>{s.label}</option>)}
              </select>
            </Field>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium text-slate-700">내용</span>
              <textarea name="content" required rows={4} maxLength={4000} className="rounded-md border border-slate-300 bg-white p-3 text-base" />
            </label>
            <Field label="대상 셔틀">
              <select name="shuttle_id" defaultValue="" className={inputClass}>
                <option value="">전체 (특정 셔틀 아님)</option>
                {(shuttles ?? []).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </select>
            </Field>
            <Field label="데이터 구분 (셔틀을 고르면 셔틀을 따름)">
              <select name="dataset" defaultValue="TEST" className={inputClass}>
                <option value="TEST">테스트</option>
                <option value="PROD">실데이터</option>
              </select>
            </Field>
            <Field label="게시 시작 (괌 시각)"><input name="publish_at" type="datetime-local" required className={inputClass} /></Field>
            <Field label="게시 종료 (괌 시각, 없으면 비움)"><input name="expire_at" type="datetime-local" className={inputClass} /></Field>
          </ActionForm>
        </section>
      )}
    </div>
  );
}
