import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { ActionForm, Field, inputClass } from "../_components/action-form";
import { DatasetBadge, StatusBadge, VerificationForm } from "../_components/verification-form";
import { addCalendarException, createCalendar, createTimetableVersion, updateCalendar } from "../_lib/actions";
import { DATA_LEVEL_LABELS, TIMETABLE_STATUS_LABELS, WEEKDAY_LABELS } from "../_lib/labels";

export default function TimetablesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">불러오는 중…</p>}>
      <Timetables />
    </Suspense>
  );
}

async function Timetables() {
  const { db, role } = await requireAdmin();
  const canWrite = role === "ADMIN";
  const [{ data: versions }, { data: shuttles }, { data: calendars }] = await Promise.all([
    db.from("timetable_version")
      .select("id, name, valid_from, valid_to, data_level, status, dataset, verification_status, shuttle(name)")
      .order("valid_from", { ascending: false }),
    db.from("shuttle").select("id, code, name").order("code"),
    db.from("service_calendar").select("*, calendar_exception(id, service_date, exception_type, reason)").order("code"),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold">시간표</h1>
      <p className="text-sm text-slate-600">
        시간표는 <strong>버전</strong> 단위로 관리합니다. 버전 안에 운행편(출발 시각·정류장별 시각)을 넣고, 자동 검사를 통과하면 게시합니다.
        사용자 화면에는 <strong>게시됨 + 검증된 버전·운행편</strong>만 나타납니다.
      
        시간표가 처음이라면 <Link href="/admin/manual#timetable" className="text-teal-700 underline">사용 설명서</Link>를 먼저 읽어 보세요.</p>

      <section className="rounded-xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold">시간표 버전</h2>
        {versions?.length ? (
          <ul className="flex flex-col divide-y divide-slate-100">
            {versions.map((v) => (
              <li key={v.id}>
                <Link href={`/admin/timetables/${v.id}`} className="flex min-h-11 flex-wrap items-center gap-2 py-2 hover:bg-slate-50">
                  <span className="font-medium">{v.name}</span>
                  <span className="text-xs text-slate-500">
                    {(v.shuttle as unknown as { name: string } | null)?.name} · {v.valid_from} ~ {v.valid_to ?? "종료일 없음"} · 수준 {v.data_level}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-1 text-xs">{TIMETABLE_STATUS_LABELS[v.status as keyof typeof TIMETABLE_STATUS_LABELS]}</span>
                  <StatusBadge status={v.verification_status} />
                  <DatasetBadge dataset={v.dataset} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">등록된 시간표 버전이 없습니다.</p>
        )}
      </section>

      {canWrite && (
        <section className="rounded-xl bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-semibold">버전 추가</h2>
          {shuttles?.length ? (
            <ActionForm action={createTimetableVersion} submitLabel="추가 후 상세로 이동" className="grid gap-3 md:grid-cols-2">
              <Field label="셔틀">
                <select name="shuttle_id" required className={inputClass}>
                  {shuttles.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                </select>
              </Field>
              <Field label="버전 이름 (예: 2027년 1월 개정)"><input name="name" required className={inputClass} /></Field>
              <Field label="유효 시작일"><input name="valid_from" type="date" required className={inputClass} /></Field>
              <Field label="유효 종료일 (없으면 비움)"><input name="valid_to" type="date" className={inputClass} /></Field>
              <Field label="자료 수준">
                <select name="data_level" defaultValue="D" className={inputClass}>
                  {Object.entries(DATA_LEVEL_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
              <p className="self-end text-xs text-slate-500">데이터 구분(테스트/실데이터)은 셔틀을 따릅니다.</p>
            </ActionForm>
          ) : (
            <p className="text-sm text-slate-500">먼저 셔틀을 추가하세요.</p>
          )}
        </section>
      )}

      <section className="rounded-xl bg-white p-4 shadow-sm">
        <h2 className="mb-1 font-semibold">운행 요일</h2>
        <p className="mb-3 text-sm text-slate-600">여러 시간표가 함께 쓰는 요일·기간 묶음입니다(GTFS calendar). 공휴일 운휴·특별 운행은 예외일로 넣습니다.</p>
        {calendars?.length ? (
          <ul className="flex flex-col divide-y divide-slate-100">
            {calendars.map((c) => {
              const days = (Object.keys(WEEKDAY_LABELS) as (keyof typeof WEEKDAY_LABELS)[]).filter((d) => c[d]).map((d) => WEEKDAY_LABELS[d]).join("");
              const exceptions = (c.calendar_exception ?? []) as { id: string; service_date: string; exception_type: number; reason: string | null }[];
              return (
                <li key={c.id} className="flex flex-col gap-2 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{c.code}</span>
                    <span className="text-sm text-slate-600">{days} · {c.start_date} ~ {c.end_date}</span>
                    <StatusBadge status={c.verification_status} />
                    <DatasetBadge dataset={c.dataset} />
                  </div>
                  {exceptions.length > 0 && (
                    <ul className="text-sm text-slate-600">
                      {exceptions.sort((a, b) => a.service_date.localeCompare(b.service_date)).map((e) => (
                        <li key={e.id}>
                          {e.service_date} · {e.exception_type === 1 ? "운행 추가" : "운휴"}{e.reason && ` · ${e.reason}`}
                        </li>
                      ))}
                    </ul>
                  )}
                  {canWrite && (
                    <>
                      <details className="rounded-md border border-slate-200 p-3">
                        <summary className="cursor-pointer text-sm font-medium">기간·요일 수정</summary>
                        <ActionForm action={updateCalendar} submitLabel="저장" className="mt-3 grid gap-3 md:grid-cols-2">
                          <input type="hidden" name="id" value={c.id} />
                          <fieldset className="flex flex-wrap items-center gap-3 text-sm md:col-span-2">
                            <legend className="mb-1 font-medium text-slate-700">운행 요일</legend>
                            {Object.entries(WEEKDAY_LABELS).map(([k, l]) => (
                              <label key={k} className="flex min-h-11 items-center gap-1">
                                <input type="checkbox" name={k} defaultChecked={c[k as keyof typeof WEEKDAY_LABELS]} className="h-5 w-5" /> {l}
                              </label>
                            ))}
                          </fieldset>
                          <Field label="시작일"><input name="start_date" type="date" required defaultValue={c.start_date} className={inputClass} /></Field>
                          <Field label="종료일"><input name="end_date" type="date" required defaultValue={c.end_date} className={inputClass} /></Field>
                        </ActionForm>
                      </details>
                      <VerificationForm table="service_calendar" id={c.id} current={c.verification_status} />
                      <ActionForm action={addCalendarException} submitLabel="예외일 추가" className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="calendar_id" value={c.id} />
                        <input name="service_date" type="date" required className={inputClass} aria-label="예외 날짜" />
                        <select name="exception_type" defaultValue="2" className={inputClass} aria-label="예외 유형">
                          <option value="2">운휴</option>
                          <option value="1">운행 추가</option>
                        </select>
                        <input name="reason" placeholder="사유 (예: 크리스마스)" className={inputClass} aria-label="사유" />
                      </ActionForm>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">등록된 운행 요일이 없습니다.</p>
        )}

        {canWrite && (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-sm font-semibold">운행 요일 추가</h3>
            <ActionForm action={createCalendar} submitLabel="추가" className="grid gap-3 md:grid-cols-2">
              <Field label="코드 (예: WEEKDAY-2027)"><input name="code" required className={inputClass} /></Field>
              <fieldset className="flex flex-wrap items-center gap-3 text-sm">
                <legend className="mb-1 font-medium text-slate-700">운행 요일</legend>
                {Object.entries(WEEKDAY_LABELS).map(([k, l]) => (
                  <label key={k} className="flex min-h-11 items-center gap-1">
                    <input type="checkbox" name={k} defaultChecked className="h-5 w-5" /> {l}
                  </label>
                ))}
              </fieldset>
              <Field label="시작일"><input name="start_date" type="date" required className={inputClass} /></Field>
              <Field label="종료일"><input name="end_date" type="date" required className={inputClass} /></Field>
              <Field label="데이터 구분">
                <select name="dataset" defaultValue="TEST" className={inputClass}>
                  <option value="TEST">테스트</option>
                  <option value="PROD">실데이터 (공식 자료·현장 확인분만)</option>
                </select>
              </Field>
            </ActionForm>
          </div>
        )}
      </section>
    </div>
  );
}
