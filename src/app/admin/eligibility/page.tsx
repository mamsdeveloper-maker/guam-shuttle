import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { eligibilityStatus } from "@/domain/eligibility";
import { EligibilityForm, ELIGIBILITY_LABELS } from "../_components/eligibility-form";
import { DatasetBadge, StatusBadge, VerificationForm } from "../_components/verification-form";

export default function EligibilityPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">불러오는 중…</p>}>
      <Eligibility />
    </Suspense>
  );
}

const STATE_LABEL = { active: "적용 중", upcoming: "시작 전", ended: "종료" } as const;

async function Eligibility() {
  const { db, role } = await requireAdmin();
  const [{ data: rows }, { data: shuttles }] = await Promise.all([
    db.from("shuttle_eligibility")
      .select("id, condition_type, is_promotion, description, effective_from, effective_to, dataset, verification_status, shuttle(name)")
      .order("effective_from", { ascending: false }),
    db.from("shuttle").select("id, name").order("code"),
  ]);
  const canWrite = role === "ADMIN";
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold">이용 혜택·기간</h1>
      <p className="text-sm text-slate-600">
        JCB 카드 무료 탑승처럼 기간이 정해진 혜택을 관리합니다. 기간·내용을 바꾸면 <b>공지 제안</b>이 자동으로 만들어지고, 공지 화면에서 검토해 게시할 수 있습니다.
        출처 확인(SOURCE_CHECKED) 이상이어야 사용자 화면에 보입니다.
      </p>
      <section className="rounded-xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold">등록된 혜택</h2>
        {rows?.length ? (
          <ul className="flex flex-col divide-y divide-slate-100">
            {rows.map((r) => {
              const state = eligibilityStatus(r.effective_from, r.effective_to, today);
              return (
                <li key={r.id} className="flex flex-col gap-3 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{(r.shuttle as unknown as { name: string } | null)?.name}</span>
                    <span className="text-sm">{ELIGIBILITY_LABELS[r.condition_type] ?? r.condition_type}</span>
                    <span className="rounded bg-slate-100 px-2 py-1 text-xs">{STATE_LABEL[state]}</span>
                    <StatusBadge status={r.verification_status} />
                    <DatasetBadge dataset={r.dataset} />
                    <span className="text-xs text-slate-500">{r.effective_from} ~ {r.effective_to ?? "기한 없음"}</span>
                  </div>
                  {canWrite && (
                    <>
                      <EligibilityForm row={r} />
                      <VerificationForm table="shuttle_eligibility" id={r.id} current={r.verification_status} />
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">등록된 혜택이 없습니다.</p>
        )}
      </section>
      {canWrite && shuttles?.length ? (
        <section className="rounded-xl bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-semibold">혜택 추가</h2>
          <EligibilityForm shuttles={shuttles} />
        </section>
      ) : null}
    </div>
  );
}
