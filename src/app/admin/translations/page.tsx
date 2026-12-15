import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { TRANSLATABLE, translationState, type TranslationState } from "@/domain/i18n/translatable";
import { ActionForm, inputClass } from "../_components/action-form";
import { DatasetBadge } from "../_components/verification-form";
import { saveTranslation } from "../_lib/actions";

const STATE_LABELS: Record<TranslationState, { label: string; tone: string }> = {
  MISSING: { label: "번역 없음", tone: "bg-red-100 text-red-800" },
  STALE: { label: "원문 변경됨 · 재검수", tone: "bg-amber-100 text-amber-800" },
  MACHINE: { label: "기계 번역", tone: "bg-amber-100 text-amber-800" },
  DRAFT: { label: "초안", tone: "bg-slate-100 text-slate-700" },
  REVIEWED: { label: "검수 완료", tone: "bg-teal-100 text-teal-800" },
};

export default function TranslationsPage({ searchParams }: PageProps<"/admin/translations">) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">불러오는 중…</p>}>
      <Translations searchParams={searchParams} />
    </Suspense>
  );
}

type Row = Record<string, string | null> & { id: string; dataset: "PROD" | "TEST" };
type TRow = { entity_id: string; field_name: string; value: string; status: "MACHINE" | "DRAFT" | "REVIEWED"; source_hash: string | null };

async function Translations({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { db, role } = await requireAdmin();
  const canWrite = role === "ADMIN";

  const { data: locales } = await db.from("locale").select("code, name_native, is_enabled").eq("is_default", false).order("sort_order");
  const localeCode = (locales ?? []).some((l) => l.code === sp.locale) ? String(sp.locale) : (locales?.[0]?.code ?? "en");
  const entity = TRANSLATABLE.find((e) => e.type === sp.type) ?? TRANSLATABLE[0];
  const onlyTodo = sp.filter !== "all";

  const columns = ["id", "dataset", ...new Set([entity.labelColumn, ...entity.fields.map((f) => f.name)])].join(", ");
  const [{ data: rows }, { data: translations }] = await Promise.all([
    db.from(entity.type).select(columns).order(entity.labelColumn),
    db.from("translation").select("entity_id, field_name, value, status, source_hash").eq("entity_type", entity.type).eq("locale_code", localeCode),
  ]);
  const tByKey = new Map(((translations ?? []) as TRow[]).map((t) => [`${t.entity_id}:${t.field_name}`, t]));

  const items = ((rows ?? []) as unknown as Row[]).flatMap((row) =>
    entity.fields.flatMap((field) => {
      const original = row[field.name];
      const t = tByKey.get(`${row.id}:${field.name}`) ?? null;
      const state = translationState(original, t ? { value: t.value, status: t.status, sourceHash: t.source_hash } : null);
      if (!state) return [];
      return [{ row, field, original: original!, t, state }];
    }),
  );
  const todoStates: TranslationState[] = ["MISSING", "STALE", "MACHINE", "DRAFT"];
  const shown = onlyTodo ? items.filter((i) => todoStates.includes(i.state)) : items;
  const requiredMissing = localeCode === "en" ? items.filter((i) => i.field.properNoun && i.state !== "REVIEWED").length : 0;

  const href = (patch: Record<string, string>) => {
    const q = new URLSearchParams({ type: entity.type, locale: localeCode, filter: onlyTodo ? "todo" : "all", ...patch });
    return `/admin/translations?${q}`;
  };
  const tab = (active: boolean) => `rounded px-3 py-2 text-sm ${active ? "bg-teal-700 text-white" : "bg-white text-slate-700 hover:bg-slate-100"}`;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">번역</h1>
      <p className="text-sm text-slate-600">
        원문은 한국어이며 각 화면에서 입력합니다. 여기서는 다른 언어 번역을 입력·검수합니다.
        번역이 없으면 대체 언어(일본어 → 영어 → 한국어)로 보입니다. <strong>고유명사(정류장·셔틀·노선 이름)는 검수 완료된 번역만</strong> 사용자에게 보입니다.
      </p>

      <div className="flex flex-wrap gap-2">
        {(locales ?? []).map((l) => (
          <Link key={l.code} href={href({ locale: l.code })} className={tab(l.code === localeCode)}>
            {l.name_native}{!l.is_enabled && " (비활성)"}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {TRANSLATABLE.map((e) => (
          <Link key={e.type} href={href({ type: e.type })} className={tab(e.type === entity.type)}>{e.label}</Link>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={href({ filter: "todo" })} className={tab(onlyTodo)}>할 일만</Link>
        <Link href={href({ filter: "all" })} className={tab(!onlyTodo)}>전체</Link>
        <span className="text-sm text-slate-600">{shown.length} / {items.length}개</span>
      </div>
      {requiredMissing > 0 && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          공개 전 필수: 영어 고유명사 {requiredMissing}개가 아직 검수 완료되지 않았습니다. 영어 이용자에게 한국어 이름이 그대로 보입니다.
        </p>
      )}

      <section className="rounded-xl bg-white p-4 shadow-sm">
        {shown.length === 0 ? (
          <p className="text-sm text-slate-500">{items.length ? "할 일이 없습니다." : "번역할 원문이 없습니다."}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-slate-100">
            {shown.map(({ row, field, original, t, state }) => (
              <li key={`${row.id}:${field.name}`} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-medium text-slate-700">{row[entity.labelColumn] === row.id ? row.id.slice(0, 8) : row[entity.labelColumn]}</span>
                  <span className="text-slate-500">{field.label}{field.properNoun && " · 고유명사"}</span>
                  <span className={`rounded px-2 py-0.5 ${STATE_LABELS[state].tone}`}>{STATE_LABELS[state].label}</span>
                  <DatasetBadge dataset={row.dataset} />
                </div>
                <p className="whitespace-pre-wrap rounded bg-slate-50 p-2 text-sm"><span className="text-xs text-slate-500">원문 </span>{original}</p>
                {canWrite ? (
                  <ActionForm action={saveTranslation} submitLabel="저장" className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="entity_type" value={entity.type} />
                    <input type="hidden" name="entity_id" value={row.id} />
                    <input type="hidden" name="field_name" value={field.name} />
                    <input type="hidden" name="locale_code" value={localeCode} />
                    {field.multiline ? (
                      <textarea name="value" defaultValue={t?.value ?? ""} rows={2} aria-label="번역" className="min-w-64 flex-1 rounded-md border border-slate-300 bg-white p-3 text-base" />
                    ) : (
                      <input name="value" defaultValue={t?.value ?? ""} aria-label="번역" className={`${inputClass} min-w-64 flex-1`} />
                    )}
                    <select name="status" defaultValue={state === "STALE" || !t ? "DRAFT" : t.status} aria-label="번역 상태" className={inputClass}>
                      <option value="DRAFT">초안</option>
                      <option value="MACHINE">기계 번역</option>
                      <option value="REVIEWED">검수 완료</option>
                    </select>
                  </ActionForm>
                ) : (
                  <p className="text-sm">{t?.value ?? "—"}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
