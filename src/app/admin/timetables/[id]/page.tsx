import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { ISSUE_LABELS, loadPublishIssues } from "@/lib/admin/timetable";
import { canPublish } from "@/domain/timetable/publish-checks";
import { formatServiceMinutes } from "@/domain/time/guam-time";
import { ActionForm, Field, inputClass } from "../../_components/action-form";
import { OpButtons } from "../../_components/op-buttons";
import { DatasetBadge, StatusBadge, VerificationForm } from "../../_components/verification-form";
import { changeTimetableStatus, createTrip, deleteTrip, verifyAllTrips } from "../../_lib/actions";
import { DATA_LEVEL_LABELS, TIMETABLE_STATUS_LABELS } from "../../_lib/labels";

export default function TimetableDetailPage({ params }: PageProps<"/admin/timetables/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">불러오는 중…</p>}>
      <TimetableDetail params={params} />
    </Suspense>
  );
}

function timeText(min: number | null | undefined) {
  if (min == null) return "—";
  const { text, dayOffset } = formatServiceMinutes(min);
  return dayOffset ? `${text}(+${dayOffset})` : text;
}

type RouteStopRow = { id: string; direction_id: string; sequence: number; stop: { name: string; code: string } };
type TripRow = {
  id: string;
  direction_id: string;
  first_departure_min: number;
  verification_status: string;
  service_calendar: { code: string };
  stop_time: { route_stop_id: string; departure_min: number | null; arrival_min: number | null }[];
};

async function TimetableDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, role } = await requireAdmin();
  const { data: version } = await db
    .from("timetable_version")
    .select("id, shuttle_id, name, valid_from, valid_to, data_level, status, published_at, dataset, verification_status, shuttle(name)")
    .eq("id", id)
    .maybeSingle();
  if (!version) notFound();
  const canWrite = role === "ADMIN";
  const isDraft = version.status === "DRAFT";

  const [{ data: directionRows }, { data: calendars }, { data: tripRows }, issues] = await Promise.all([
    db.from("route_direction").select("id, name, route!inner(name, shuttle_id)").eq("route.shuttle_id", version.shuttle_id),
    db.from("service_calendar").select("id, code").eq("dataset", version.dataset).order("code"),
    db.from("trip")
      .select("id, direction_id, first_departure_min, verification_status, service_calendar(code), stop_time(route_stop_id, arrival_min, departure_min)")
      .eq("timetable_version_id", id)
      .order("first_departure_min"),
    loadPublishIssues(db, id),
  ]);
  const directions = (directionRows ?? []) as unknown as { id: string; name: string; route: { name: string } }[];
  const trips = (tripRows ?? []) as unknown as TripRow[];
  const { data: rsRows } = directions.length
    ? await db.from("route_stop").select("id, direction_id, sequence, stop(name, code)").in("direction_id", directions.map((d) => d.id)).order("sequence")
    : { data: [] };
  const routeStops = (rsRows ?? []) as unknown as RouteStopRow[];
  const publishable = issues ? canPublish(issues) : false;
  const errors = (issues ?? []).filter((i) => i.severity === "error");
  const warnings = (issues ?? []).filter((i) => i.severity === "warning");
  const verified = (s: string) => s === "SOURCE_CHECKED" || s === "FIELD_VERIFIED";
  const unverifiedTrips = trips.filter((t) => !verified(t.verification_status)).length;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/timetables" className="text-sm text-teal-700">← 시간표 목록</Link>

      <section className="rounded-xl bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold">{version.name}</h1>
          <span className="rounded bg-slate-100 px-2 py-1 text-xs">{TIMETABLE_STATUS_LABELS[version.status as keyof typeof TIMETABLE_STATUS_LABELS]}</span>
          <StatusBadge status={version.verification_status} />
          <DatasetBadge dataset={version.dataset} />
        </div>
        <p className="mt-1 text-sm text-slate-600">
          {(version.shuttle as unknown as { name: string } | null)?.name} · {version.valid_from} ~ {version.valid_to ?? "종료일 없음"} · 자료 수준 {DATA_LEVEL_LABELS[version.data_level as keyof typeof DATA_LEVEL_LABELS]}
        </p>
        {canWrite && <div className="mt-3"><VerificationForm table="timetable_version" id={version.id} current={version.verification_status} /></div>}
      </section>

      <section className="rounded-xl bg-white p-4 shadow-sm">
        <h2 className="mb-2 font-semibold">게시 전 자동 검사</h2>
        {errors.length === 0 && warnings.length === 0 && <p className="text-sm text-teal-700">문제가 없습니다.</p>}
        {errors.length > 0 && (
          <ul className="mb-2 list-disc pl-5 text-sm text-red-700">
            {errors.map((i, n) => <li key={n}>오류: {ISSUE_LABELS[i.code]}</li>)}
          </ul>
        )}
        {warnings.length > 0 && (
          <ul className="mb-2 list-disc pl-5 text-sm text-amber-800">
            {warnings.map((i, n) => <li key={n}>주의: {ISSUE_LABELS[i.code]}</li>)}
          </ul>
        )}
        <ul className="mb-3 text-sm text-slate-600">
          <li>· 사용자 화면 노출 조건: 실데이터 + 게시됨 + 버전 검증 + 운행편 검증 + 운행 요일 검증</li>
          {!verified(version.verification_status) && <li className="text-amber-800">· 버전이 아직 검증되지 않아 게시해도 사용자에게 보이지 않습니다.</li>}
          {unverifiedTrips > 0 && <li className="text-amber-800">· 검증되지 않은 운행편 {unverifiedTrips}개는 게시해도 보이지 않습니다.</li>}
        </ul>
        {canWrite && (
          <OpButtons
            action={changeTimetableStatus}
            fields={{ timetable_version_id: version.id }}
            ops={[
              { op: "publish", label: "게시", disabled: !isDraft || !publishable, confirm: "이 시간표를 게시할까요?" },
              { op: "draft", label: "작성 중으로 되돌리기", disabled: isDraft, danger: true },
              { op: "archive", label: "보관", disabled: version.status === "ARCHIVED", danger: true, confirm: "보관하면 사용자 화면에서 내려갑니다. 계속할까요?" },
            ]}
          />
        )}
      </section>

      {canWrite && trips.length > 0 && (
        <section className="rounded-xl bg-white p-4 shadow-sm">
          <h2 className="mb-2 font-semibold">운행편 검증 (일괄)</h2>
          <ActionForm action={verifyAllTrips} submitLabel="모든 운행편 상태 변경" className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="timetable_version_id" value={version.id} />
            <select name="status" defaultValue="SOURCE_CHECKED" className={inputClass} aria-label="검증 상태">
              <option value="UNVERIFIED">미검증</option>
              <option value="SOURCE_CHECKED">출처 확인</option>
              <option value="FIELD_VERIFIED">현장 검증</option>
              <option value="OUTDATED">재확인 필요</option>
              <option value="REJECTED">사용 안 함</option>
            </select>
            <input name="note" placeholder="근거 (예: 운영사 공식 시간표 2027-01판)" className={`${inputClass} min-w-56 flex-1`} aria-label="검증 근거" />
          </ActionForm>
        </section>
      )}

      {directions.length === 0 && (
        <p className="rounded-xl bg-white p-4 text-sm text-amber-800 shadow-sm">이 셔틀에 노선 방향이 없습니다. 노선 화면에서 방향과 정차를 먼저 등록하세요.</p>
      )}

      {directions.map((d) => {
        const stops = routeStops.filter((r) => r.direction_id === d.id);
        const dirTrips = trips.filter((t) => t.direction_id === d.id);
        return (
          <section key={d.id} className="rounded-xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 font-semibold">{d.route.name} · {d.name}</h2>
            {stops.length < 2 ? (
              <p className="text-sm text-amber-800">정차가 2곳 이상 있어야 운행편을 넣을 수 있습니다.</p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left">
                        <th className="whitespace-nowrap py-2 pr-3">운행 요일</th>
                        {stops.map((s) => <th key={s.id} className="whitespace-nowrap py-2 pr-3">{s.sequence}. {s.stop.name}</th>)}
                        <th className="py-2 pr-3">검증</th>
                        {canWrite && isDraft && <th />}
                      </tr>
                    </thead>
                    <tbody>
                      {dirTrips.map((t) => (
                        <tr key={t.id} className="border-b border-slate-100">
                          <td className="whitespace-nowrap py-2 pr-3">{t.service_calendar?.code}</td>
                          {stops.map((s) => {
                            const st = t.stop_time.find((x) => x.route_stop_id === s.id);
                            return <td key={s.id} className="whitespace-nowrap py-2 pr-3 tabular-nums">{timeText(st?.departure_min ?? st?.arrival_min)}</td>;
                          })}
                          <td className="py-2 pr-3"><StatusBadge status={t.verification_status} /></td>
                          {canWrite && isDraft && (
                            <td className="py-2">
                              <OpButtons action={deleteTrip} fields={{ id: t.id }} ops={[{ op: "delete", label: "지우기", danger: true, confirm: "이 운행편을 지울까요?" }]} />
                            </td>
                          )}
                        </tr>
                      ))}
                      {dirTrips.length === 0 && (
                        <tr><td colSpan={stops.length + 3} className="py-2 text-slate-500">운행편이 없습니다.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {canWrite && isDraft && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <h3 className="mb-1 text-sm font-semibold">운행편 추가</h3>
                    <p className="mb-2 text-xs text-slate-500">07:30처럼 입력합니다. 서지 않는 정류장은 비워 두고, 자정을 넘기면 24:10처럼 입력하세요.</p>
                    {calendars?.length ? (
                      <ActionForm action={createTrip} submitLabel="운행편 추가" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <input type="hidden" name="timetable_version_id" value={version.id} />
                        <input type="hidden" name="direction_id" value={d.id} />
                        <Field label="운행 요일">
                          <select name="calendar_id" required className={inputClass}>
                            {calendars.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
                          </select>
                        </Field>
                        {stops.map((s) => (
                          <Field key={s.id} label={`${s.sequence}. ${s.stop.name}`}>
                            <input name={`t_${s.id}`} inputMode="numeric" placeholder="HH:MM" pattern="\d{1,2}:\d{2}" className={inputClass} />
                          </Field>
                        ))}
                      </ActionForm>
                    ) : (
                      <p className="text-sm text-amber-800">이 시간표와 같은 데이터 구분의 운행 요일이 없습니다. 시간표 목록 화면에서 먼저 추가하세요.</p>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
