import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary } from "./dictionaries";
import { hasLocale } from "@/i18n/config";
import { getHomeData } from "@/lib/data/home";
import { displayModeFor } from "@/domain/verification/visibility";

/** UI-001 HOME (FR-001). 경로 검색(FR-002)은 Phase 2. */
export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const [dict, data] = await Promise.all([getDictionary(lang), getHomeData(lang)]);
  const dateFmt = new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeZone: "Pacific/Guam" });

  return (
    <div className="flex flex-col gap-6">
      <section className="sky-band relative overflow-hidden rounded-3xl p-5 pb-6 text-white shadow-md">
        <svg viewBox="0 0 320 90" aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-24 w-full">
          <g fill="#fff" opacity="0.85">
            <ellipse cx="46" cy="30" rx="34" ry="9" /><ellipse cx="70" cy="22" rx="22" ry="11" />
            <ellipse cx="262" cy="52" rx="28" ry="8" /><ellipse cx="280" cy="45" rx="16" ry="9" />
          </g>
        </svg>
        <p className="font-script relative text-4xl leading-tight drop-shadow-[0_2px_6px_rgba(0,90,150,0.35)]">Håfa Adai!</p>
        <h1 className="relative mt-1 text-2xl drop-shadow-[0_1px_4px_rgba(0,90,150,0.35)]">{dict.home.heroTitle}</h1>
        <p className="relative mt-1 text-sm text-white/95">{dict.home.heroSubtitle}</p>
        <Link href={`/${lang}/plan`} className="relative mt-4 flex min-h-12 items-center justify-between rounded-2xl bg-white px-4 py-3 font-semibold text-teal-800 shadow-sm hover:bg-teal-50">
          {dict.home.planCta}
          <span aria-hidden>›</span>
        </Link>
        <p className="relative mt-2 text-sm text-sky-900">{dict.home.planHint}</p>
        <svg viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden className="absolute inset-x-0 bottom-[-1px] h-4 w-full"><path d="M0 8 Q25 0 50 8 T100 8 T150 8 T200 8 V16 H0Z" fill="#f1fafc" /></svg>
      </section>

      {!data.connected && (
        <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          {dict.status.dataNotConnected}
        </p>
      )}

      <section aria-labelledby="shuttles-heading">
        <h2 id="shuttles-heading" className="mb-3 text-xl text-teal-800">{dict.home.shuttles}</h2>
        {data.connected && data.shuttles.length > 0 ? (
          <ul className="grid auto-rows-fr gap-3 sm:grid-cols-2">
            {data.shuttles.map((s) => {
              const mode = displayModeFor("stop", s.verificationStatus);
              return (
                <li key={s.id} className="flex">
                  <Link href={`/${lang}/shuttles/${encodeURIComponent(s.code)}`} className="soft-card flex min-h-28 w-full items-center gap-3 p-4">
                  <span aria-hidden className="h-8 w-2 rounded-full" style={{ background: s.colorHex ?? "#94a3b8" }} />
                  <div className="flex-1">
                    <p className="font-semibold">{s.name}</p>
                    {s.jcbFree && <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border-2 border-red-600 bg-white px-3 py-1 text-sm font-bold leading-none text-red-700"><span aria-hidden className="inline-block -translate-y-[2px] leading-none">💳</span>{dict.home.jcbFree}</span>}
                    {s.verifiedAt && (
                      <p className="text-xs text-slate-500">{dict.home.lastChecked}: {dateFmt.format(new Date(s.verifiedAt))}</p>
                    )}
                  </div>
                  {mode === "UNVERIFIED_BADGE" && (
                    <span className="rounded bg-amber-100 px-2 py-1 text-xs text-amber-800">{dict.status.unverified}</span>
                  )}
                  <span aria-hidden className="text-slate-400">›</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">{dict.home.noShuttles}</p>
        )}
      </section>

      <section aria-labelledby="notices-heading">
        <h2 id="notices-heading" className="mb-3 text-xl text-teal-800">{dict.home.notices}</h2>
        {data.connected && data.notices.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {data.notices.map((n) => (
              <li key={n.id} className="soft-card p-3">
                <p className="font-medium">{n.title}</p>
                <p className="text-xs text-slate-500">{dateFmt.format(new Date(n.publishAt))}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">{dict.home.noNotices}</p>
        )}
      </section>
    </div>
  );
}
