import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { ActionForm, Field, inputClass } from "../../_components/action-form";
import { DatasetBadge, StatusBadge, VerificationForm } from "../../_components/verification-form";
import { OpButtons } from "../../_components/op-buttons";
import { PhotoUploader } from "../../_components/photo-uploader";
import { changePhoto, createStopPoint } from "../../_lib/actions";
import { allowedPhotoTypes } from "@/domain/admin/photo";

const PHOTO_TYPE_LABELS = { BOARDING: "승차 위치", ALIGHTING: "하차 위치", LANDMARK: "주변 랜드마크" } as const;
type PhotoRow = {
  id: string; stop_point_id: string; photo_type: keyof typeof PHOTO_TYPE_LABELS; storage_key: string;
  description: string | null; direction_description: string | null; taken_at: string | null;
  is_primary: boolean; is_active: boolean; verification_status: string;
};

const POINT_LABELS = { BOARDING: "승차", ALIGHTING: "하차", BOTH: "승하차" } as const;

export default function StopDetailPage({ params }: PageProps<"/admin/stops/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">불러오는 중…</p>}>
      <StopDetail params={params} />
    </Suspense>
  );
}

async function StopDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, role } = await requireAdmin();
  const [{ data: stop }, { data: points }] = await Promise.all([
    db.from("stop_admin_v").select("*").eq("id", id).maybeSingle(),
    db.from("stop_point_admin_v").select("*").eq("stop_id", id).order("point_type"),
  ]);
  if (!stop) notFound();
  const canWrite = role === "ADMIN";
  const pointIds = (points ?? []).map((p) => p.id);
  const { data: photoRows } = pointIds.length
    ? await db.from("photo").select("*").in("stop_point_id", pointIds).order("created_at", { ascending: false })
    : { data: [] };
  const photos = (photoRows ?? []) as PhotoRow[];
  // 비공개 버킷: 관리 화면 표시용 1시간짜리 서명 URL
  const { data: signed } = photos.length
    ? await db.storage.from("photos").createSignedUrls(photos.map((p) => p.storage_key), 3600)
    : { data: [] };
  const urlByKey = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/stops" className="text-sm text-teal-700">← 정류장 목록</Link>
      <section className="rounded-xl bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold">{stop.name}</h1>
          <span className="text-sm text-slate-500">{stop.code}</span>
          <StatusBadge status={stop.verification_status} />
          <DatasetBadge dataset={stop.dataset} />
        </div>
        <p className="mt-1 text-sm text-slate-600">대표 좌표: {stop.lat}, {stop.lng}</p>
        {stop.location_description && <p className="text-sm text-slate-600">{stop.location_description}</p>}
        {canWrite && <div className="mt-3"><VerificationForm table="stop" id={stop.id} current={stop.verification_status} /></div>}
      </section>

      <section className="rounded-xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold">승하차 지점</h2>
        {points?.length ? (
          <ul className="flex flex-col divide-y divide-slate-100">
            {points.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{POINT_LABELS[p.point_type as keyof typeof POINT_LABELS]} 지점</span>
                  <StatusBadge status={p.verification_status} />
                  <span className="text-xs text-slate-500">
                    {p.lat}, {p.lng}{p.location_accuracy_m != null && ` (±${p.location_accuracy_m}m)`}
                  </span>
                </div>
                {p.description && <p className="text-sm text-slate-700">{p.description}</p>}
                {p.landmark_description && <p className="text-sm text-slate-500">주변: {p.landmark_description}</p>}
                {canWrite && <VerificationForm table="stop_point" id={p.id} current={p.verification_status} />}

                <div className="mt-2 rounded-lg bg-slate-50 p-3">
                  <h3 className="mb-2 text-sm font-semibold">사진</h3>
                  {photos.filter((ph) => ph.stop_point_id === p.id).length === 0 && (
                    <p className="mb-2 text-sm text-amber-800">사진이 없습니다. 사용자 화면에는 &quot;사진 준비 중&quot;으로 표시됩니다.</p>
                  )}
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {photos.filter((ph) => ph.stop_point_id === p.id).map((ph) => (
                      <li key={ph.id} className={`flex flex-col gap-2 rounded-md bg-white p-2 ${ph.is_active ? "" : "opacity-60"}`}>
                        {urlByKey.get(ph.storage_key) ? (
                          // eslint-disable-next-line @next/next/no-img-element -- 비공개 버킷의 서명 URL
                          <img src={urlByKey.get(ph.storage_key) ?? undefined} alt={ph.description ?? PHOTO_TYPE_LABELS[ph.photo_type]} className="aspect-[4/3] w-full rounded object-cover" />
                        ) : (
                          <div className="flex aspect-[4/3] items-center justify-center rounded bg-slate-200 text-xs text-slate-500">파일 없음</div>
                        )}
                        <div className="flex flex-wrap items-center gap-1 text-xs">
                          <span className="font-medium">{PHOTO_TYPE_LABELS[ph.photo_type]}</span>
                          {ph.is_primary && <span className="rounded bg-teal-100 px-2 py-0.5 text-teal-800">대표</span>}
                          {!ph.is_active && <span className="rounded bg-slate-200 px-2 py-0.5">숨김</span>}
                          <StatusBadge status={ph.verification_status} />
                          {ph.taken_at && <span className="text-slate-500">촬영 {ph.taken_at}</span>}
                        </div>
                        {ph.description && <p className="text-sm">{ph.description}</p>}
                        {ph.direction_description && <p className="text-xs text-slate-500">방향: {ph.direction_description}</p>}
                        {canWrite && (
                          <>
                            <OpButtons
                              action={changePhoto}
                              fields={{ id: ph.id }}
                              ops={[
                                { op: "primary", label: "대표로", disabled: ph.is_primary },
                                ph.is_active ? { op: "hide", label: "숨기기", danger: true } : { op: "show", label: "다시 보이기" },
                                { op: "delete", label: "삭제", danger: true, confirm: "사진 파일과 기록을 지울까요? 되돌릴 수 없습니다." },
                              ]}
                            />
                            <VerificationForm table="photo" id={ph.id} current={ph.verification_status} />
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                  {canWrite && (
                    <details className="mt-3">
                      <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-teal-700">사진 올리기</summary>
                      <PhotoUploader pointId={p.id} dataset={p.dataset} types={allowedPhotoTypes(p.point_type)} />
                    </details>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-amber-800">등록된 승하차 지점이 없습니다. 이 정류장은 노선에서 승차 지점으로 쓸 수 없습니다.</p>
        )}
      </section>

      {canWrite && (
        <section className="rounded-xl bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-semibold">지점 추가</h2>
          <p className="mb-3 text-sm text-slate-600">현장에서 실제 지점 위에 서서 측정한 좌표를 입력하세요. 측정 오차도 함께 기록합니다.</p>
          <ActionForm action={createStopPoint} submitLabel="추가" className="grid gap-3 md:grid-cols-2">
            <input type="hidden" name="stop_id" value={stop.id} />
            <Field label="지점 유형">
              <select name="point_type" required className={inputClass} defaultValue="BOARDING">
                <option value="BOARDING">승차</option>
                <option value="ALIGHTING">하차</option>
                <option value="BOTH">승하차</option>
              </select>
            </Field>
            <Field label="측정 오차 (m)"><input name="location_accuracy_m" inputMode="decimal" className={inputClass} /></Field>
            <Field label="위도"><input name="lat" inputMode="decimal" required className={inputClass} /></Field>
            <Field label="경도"><input name="lng" inputMode="decimal" required className={inputClass} /></Field>
            <Field label="지점 설명 (예: 정문 왼쪽 버스 표지판 앞)"><input name="description" className={inputClass} /></Field>
            <Field label="주변 랜드마크"><input name="landmark_description" className={inputClass} /></Field>
          </ActionForm>
        </section>
      )}
    </div>
  );
}
