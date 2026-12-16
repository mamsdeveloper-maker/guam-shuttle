import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { hasLocale, type Locale } from "@/i18n/config";
import { getShuttleDetail, type PublicDirection } from "@/lib/data/public";
import { getDictionary, type Dictionary } from "../../dictionaries";
import { BusTracker } from "../../_components/bus-tracker";
import { TimetableTabs } from "../../_components/timetable-tabs";
import { schematicFor, type Schematic } from "@/lib/schematics";
import { PageLoading, UnverifiedBadge } from "../../_components/service-time";
import { JCB_CARD } from "@/domain/eligibility";

/** UI-004 셔틀 상세: 노선·방향별 정류장 순서와 시간표 */
export default function ShuttlePage({ params }: PageProps<"/[lang]/shuttles/[code]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <ShuttleDetail params={params} />
    </Suspense>
  );
}

const SEVERITY_TONE = { INFO: "border-slate-200 bg-white", WARNING: "border-amber-300 bg-amber-50", CRITICAL: "border-red-300 bg-red-50" } as const;

async function ShuttleDetail({ params }: { params: Promise<{ lang: string; code: string }> }) {
  const { lang, code } = await params;
  if (!hasLocale(lang)) notFound();
  const [dict, shuttle] = await Promise.all([getDictionary(lang), getShuttleDetail(decodeURIComponent(code), lang)]);
  if (!shuttle) notFound();
  const dateFmt = new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeZone: "Pacific/Guam" });

  return (
    <div className="flex flex-col gap-6">
      <Link href={`/${lang}`} className="text-sm text-teal-700">{dict.common.back}</Link>
      <header className="page-hero flex items-center gap-3">
        <span aria-hidden className="h-10 w-2 rounded-full" style={{ background: shuttle.colorHex ?? "#94a3b8" }} />
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{shuttle.name}</h1>
          {shuttle.verifiedAt && <p className="text-xs text-slate-500">{dict.common.lastChecked}: {dateFmt.format(new Date(shuttle.verifiedAt))}</p>}
        </div>
        {shuttle.unverified && <UnverifiedBadge label={dict.common.unverified} />}
      </header>

      {shuttle.eligibility.filter((e) => e.type === JCB_CARD).map((e) => (
        <section key={e.type + e.from} aria-label={dict.shuttle.jcb.title} className={`rounded-xl border p-4 ${e.status === "ended" ? "border-slate-200 bg-slate-50" : "border-red-400 bg-white"}`}>
          <h2 className="flex items-center gap-2 text-base font-bold text-red-800">
            <span aria-hidden className="inline-block -translate-y-[2px] leading-none">💳</span> {dict.shuttle.jcb.title}
          </h2>
          {e.status === "ended" ? (
            <p className="mt-1 text-sm text-slate-700">{dict.shuttle.jcb.ended}</p>
          ) : (
            <>
              <p className="mt-1 text-sm font-medium text-red-800">{dict.shuttle.jcb.lead}</p>
              {e.status === "upcoming" && <p className="mt-1 text-sm font-semibold text-amber-800">{dict.shuttle.jcb.upcoming.replace("{date}", dateFmt.format(new Date(`${e.from}T12:00:00Z`)))}</p>}
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                <li>{dict.shuttle.jcb.card}</li>
                <li>{dict.shuttle.jcb.people}</li>
                <li>{dict.shuttle.jcb.scope}</li>
                <li>{dict.shuttle.jcb.period.replace("{from}", dateFmt.format(new Date(`${e.from}T12:00:00Z`))).replace("{to}", e.to ? dateFmt.format(new Date(`${e.to}T12:00:00Z`)) : "—")}</li>
              </ul>
              <p className="mt-2 text-xs text-slate-500">{dict.shuttle.jcb.basis}</p>
            </>
          )}
        </section>
      ))}

      {shuttle.notices.length > 0 && (
        <section aria-label={dict.shuttle.notices} className="flex flex-col gap-2">
          {shuttle.notices.map((n) => (
            <div key={n.id} role={n.severity === "CRITICAL" ? "alert" : undefined} className={`rounded-lg border p-3 ${SEVERITY_TONE[n.severity]}`}>
              <p className="font-semibold">{n.title}</p>
              <p className="whitespace-pre-wrap text-sm text-slate-700">{n.content}</p>
            </div>
          ))}
        </section>
      )}

      {shuttle.routes.length === 0 && <p className="text-sm text-slate-500">{dict.shuttle.noStops}</p>}

      {shuttle.routes.map((r) => (
        <section key={r.id} className="flex flex-col gap-4">
          <div>
            <h2 className="text-lg font-semibold">{r.name} <span className="text-sm font-normal text-slate-500">· {dict.shuttle.pattern[r.pattern]}</span></h2>
            {r.description && <p className="text-sm text-slate-600">{r.description}</p>}
          </div>
          {r.directions.map((d) => <Direction key={d.id} direction={d} lang={lang} dict={dict} color={shuttle.colorHex ?? "#0f766e"} schematic={schematicFor(shuttle.code)} />)}
        </section>
      ))}

      {/* 비공식 안내 + 출처·확인일 */}
      <footer className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
        <p>{dict.shuttle.disclaimer}</p>
        {shuttle.sources.length > 0 && (
          <ul className="mt-1.5 flex flex-col gap-0.5">
            {shuttle.sources.map((s, i) => (
              <li key={i}>
                {dict.shuttle.source}:{" "}
                {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-teal-700 underline">{s.name}</a> : s.name}
                {s.checkedAt && <> · {dict.shuttle.checkedOn.replace("{date}", dateFmt.format(new Date(s.checkedAt)))}</>}
              </li>
            ))}
          </ul>
        )}
      </footer>
    </div>
  );
}

function Direction({ direction: d, lang, dict, color, schematic }: { direction: PublicDirection; lang: Locale; dict: Dictionary; color: string; schematic: Schematic | null }) {
  const tt = d.timetable;
  // 연속 요일은 "월~토"처럼 줄여 쓴다
  const days = (ws: number[]) => {
    const sorted = [...ws].sort((a, b) => a - b);
    const contiguous = sorted.length >= 3 && sorted.every((w, i) => i === 0 || w === sorted[i - 1] + 1);
    return contiguous ? `${dict.weekdays[sorted[0]]}~${dict.weekdays[sorted.at(-1)!]}` : sorted.map((w) => dict.weekdays[w]).join("·");
  };
  return (
    <article className="soft-card p-4">
      <h3 className="font-semibold">{d.name}{d.headsign && <span className="font-normal text-slate-500"> → {d.headsign}</span>}</h3>

      {d.stops.length > 1 && (schematic || d.stops.every((s) => s.lat !== null && s.lng !== null)) ? (
        <>
        <BusTracker
          points={d.stops.map((s) => ({ code: s.stopCode, name: s.stopName, href: `/${lang}/stops/${encodeURIComponent(s.stopCode)}`, lat: s.lat, lng: s.lng }))}
          schematic={schematic}
          groups={tt && !tt.upcoming ? tt.groups : []}
          groupLabels={tt && !tt.upcoming ? tt.groups.map((g) => days(g.weekdays)) : []}
          color={color}
          labels={{ ...dict.shuttle.live, openMap: dict.common.openMap, zoom: { zoomIn: dict.plan.zoomIn, zoomOut: dict.plan.zoomOut, fitRoute: dict.plan.fitRoute, resetView: dict.plan.resetView } }}
        />
        <details className="mt-2 text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-medium text-teal-800">{dict.shuttle.stopDetails}</summary>
          <ol className="flex flex-col gap-1 pb-2">
            {d.stops.map((s) => (
              <li key={s.sequence}>
                <Link href={`/${lang}/stops/${encodeURIComponent(s.stopCode)}`} className="inline-flex min-h-8 items-center text-teal-800 hover:underline">{s.sequence}. {s.stopName}</Link>
                {s.unverified && <> <UnverifiedBadge label={dict.common.unverified} /></>}
              </li>
            ))}
          </ol>
        </details>
        </>
      ) : d.stops.length ? (
        <ol className="mt-3 flex flex-col gap-1 text-sm">
          {d.stops.map((s) => (
            <li key={s.sequence}>
              <Link href={`/${lang}/stops/${encodeURIComponent(s.stopCode)}`} className="text-teal-800 hover:underline">{s.sequence}. {s.stopName}</Link>
              {s.unverified && <> <UnverifiedBadge label={dict.common.unverified} /></>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2 text-sm text-slate-500">{dict.shuttle.noStops}</p>
      )}

      <h4 className="mt-2 font-semibold">{dict.shuttle.timetable}</h4>
      <p className="text-xs text-slate-600">{dict.shuttle.guamNote}</p>
      {!tt ? (
        <p className="mt-1 text-sm text-slate-500">{dict.shuttle.noTimetable}</p>
      ) : (
        <div className="mt-2 flex flex-col gap-4">
          <p className="text-xs text-slate-600">
            {tt.upcoming ? dict.shuttle.upcomingFrom.replace("{date}", tt.validFrom) : `${dict.shuttle.validPeriod}: ${tt.validFrom} ~ ${tt.validTo ?? ""}`}
            {" · "}{dict.shuttle.level[tt.dataLevel]}
          </p>
          <TimetableTabs
            lastBusPurple={!!schematic?.lastBusSegments?.length}
            color={color}
            tabs={tt.groups.map((g) => ({
              label: days(g.weekdays),
              runsToday: tt.upcoming ? null : g.runsToday,
              exceptions: g.exceptions.length
                ? g.exceptions.map((e) => `${e.date} ${e.runs ? dict.shuttle.extra : dict.shuttle.closed}${e.reason ? ` (${e.reason})` : ""}`).join(", ")
                : null,
              trips: g.trips,
            }))}
            stops={d.stops.map((s) => ({ badge: schematic?.stops[s.stopCode]?.label ?? String(s.sequence), name: s.stopName }))}
            labels={{
              stop: dict.shuttle.stops,
              trip: dict.shuttle.tripNo,
              runsToday: dict.shuttle.runsToday,
              notToday: dict.shuttle.notToday,
              exceptions: dict.shuttle.exceptions,
              nextDay: dict.common.nextDay,
              next: dict.shuttle.nextTrip,
              lastBus: dict.shuttle.lastBus,
              noStop: dict.shuttle.noStop,
              busHere: dict.shuttle.busHere,
            }}
          />
          <p className="text-xs text-slate-500">{dict.shuttle.timesNote}</p>
        </div>
      )}
    </article>
  );
}
