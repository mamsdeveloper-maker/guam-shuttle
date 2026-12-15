import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { hasLocale } from "@/i18n/config";
import { getStopDetail } from "@/lib/data/public";
import { getDictionary } from "../../dictionaries";
import { PageLoading, ServiceTime, UnverifiedBadge } from "../../_components/service-time";

/** UI-003 정류장 상세: 실제 타는 곳 사진·설명과 이 정류장을 지나는 셔틀 */
export default function StopPage({ params }: PageProps<"/[lang]/stops/[code]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <StopDetail params={params} />
    </Suspense>
  );
}

/** 지도 앱으로 넘기는 링크 (지도 API 도입 전). 정류장 좌표만 보내며 이용자 위치는 보내지 않는다. */
function mapUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

async function StopDetail({ params }: { params: Promise<{ lang: string; code: string }> }) {
  const { lang, code } = await params;
  if (!hasLocale(lang)) notFound();
  const [dict, stop] = await Promise.all([getDictionary(lang), getStopDetail(decodeURIComponent(code), lang)]);
  if (!stop) notFound();
  const dateFmt = new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeZone: "Pacific/Guam" });

  return (
    <div className="flex flex-col gap-6">
      <Link href={`/${lang}`} className="text-sm text-teal-700">{dict.common.back}</Link>
      <header className="flex flex-col gap-1">
        <div className="flex items-start gap-2">
          <h1 className="flex-1 text-2xl font-bold">{stop.name}</h1>
          {stop.unverified && <UnverifiedBadge label={dict.common.unverified} />}
        </div>
        {stop.locationDescription && <p className="text-sm text-slate-600">{stop.locationDescription}</p>}
        {stop.verifiedAt && <p className="text-xs text-slate-500">{dict.common.lastChecked}: {dateFmt.format(new Date(stop.verifiedAt))}</p>}
      </header>

      <section aria-labelledby="points-heading" className="flex flex-col gap-4">
        <h2 id="points-heading" className="text-lg font-semibold">{dict.stop.points}</h2>
        {stop.points.length === 0 && <p className="text-sm text-slate-500">{dict.stop.noPoints}</p>}
        {stop.points.map((p) => (
          <article key={p.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {p.photos.length > 0 ? (
              <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto">
                {p.photos.map((ph, i) => (
                  <figure key={i} className="w-full shrink-0 snap-start">
                    {/* eslint-disable-next-line @next/next/no-img-element -- 비공개 버킷의 서명 URL (next/image 원격 패턴 불필요) */}
                    <img
                      src={ph.url}
                      alt={ph.description ?? dict.stop.photoType[ph.type]}
                      width={ph.width ?? undefined}
                      height={ph.height ?? undefined}
                      loading={i === 0 ? "eager" : "lazy"}
                      className="aspect-[4/3] w-full bg-slate-100 object-cover"
                    />
                    <figcaption className="flex flex-wrap items-center gap-2 px-3 pt-2 text-xs text-slate-600">
                      <span className="font-medium text-slate-800">{dict.stop.photoType[ph.type]}</span>
                      {ph.description && <span>{ph.description}</span>}
                      {ph.direction && <span>· {dict.stop.direction}: {ph.direction}</span>}
                      {ph.takenAt && <span>· {dict.stop.takenAt} {ph.takenAt}</span>}
                      {ph.unverified && <UnverifiedBadge label={dict.common.unverified} />}
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center bg-slate-100 text-sm text-slate-500">{dict.status.photoPending}</div>
            )}
            <div className="flex flex-col gap-1 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{dict.stop.pointType[p.type]}</span>
                {p.unverified && <UnverifiedBadge label={dict.common.unverified} />}
              </div>
              {p.description && <p className="text-sm">{p.description}</p>}
              {p.landmark && <p className="text-sm text-slate-600">{dict.stop.landmark}: {p.landmark}</p>}
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <a href={mapUrl(p.lat, p.lng)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium text-teal-700 underline">
                  {dict.common.openMap}
                </a>
                {p.accuracyM != null && <span>{dict.stop.accuracy.replace("{m}", String(p.accuracyM))}</span>}
              </div>
            </div>
          </article>
        ))}
      </section>

      <section aria-labelledby="services-heading" className="flex flex-col gap-3">
        <h2 id="services-heading" className="text-lg font-semibold">{dict.stop.services}</h2>
        {stop.services.map((s, i) => (
          <article key={i} className="rounded-xl border border-slate-200 bg-white p-4">
            <Link href={`/${lang}/shuttles/${encodeURIComponent(s.shuttleCode)}`} className="flex min-h-11 items-center gap-2">
              <span aria-hidden className="h-6 w-1.5 rounded-full" style={{ background: s.colorHex ?? "#94a3b8" }} />
              <span className="font-semibold text-teal-800 underline-offset-2 hover:underline">{s.shuttleName}</span>
              <span className="text-sm text-slate-500">{s.routeName} · {s.directionName}</span>
            </Link>
            {(!s.boarding || !s.alighting) && (
              <p className="text-xs text-slate-500">{!s.alighting ? dict.shuttle.boardingOnly : dict.shuttle.alightingOnly}</p>
            )}
            <p className="mt-2 text-xs font-medium text-slate-600">{dict.stop.todayTimes}</p>
            {s.times ? (
              <ul className="mt-1 flex flex-wrap gap-2">
                {s.times.map((m, j) => (
                  <li key={j} className="rounded-md bg-slate-100 px-2 py-1 text-sm"><ServiceTime minutes={m} nextDayLabel={dict.common.nextDay} /></li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-slate-500">{dict.stop.noTimesToday}</p>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
