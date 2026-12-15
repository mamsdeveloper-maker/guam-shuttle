import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { io } from "next/cache";
import { hasLocale } from "@/i18n/config";
import { toGuamLocal } from "@/domain/time/guam-time";
import { getPlannerData } from "@/lib/data/planner";
import { getDictionary } from "../dictionaries";
import { PageLoading } from "../_components/service-time";
import { PlanBuilder } from "../_components/plan-builder";

/** 일정 짜기: 여러 장소를 순서대로 돌 때 셔틀 환승 경로와 막차 기준 출발 마감 */
export default function PlanPage({ params, searchParams }: PageProps<"/[lang]/plan">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Plan params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Plan({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  await io();
  const now = toGuamLocal(new Date());
  const date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : now.date;
  const [dict, data] = await Promise.all([getDictionary(lang), getPlannerData(date, lang)]);

  return (
    <div className="flex flex-col gap-4">
      <Link href={`/${lang}`} className="text-sm text-teal-700">{dict.common.back}</Link>
      <header className="page-hero">
        <h1 className="text-2xl font-bold">{dict.plan.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{dict.plan.subtitle}</p>
      </header>
      {!data ? (
        <p className="text-sm text-slate-500">{dict.status.dataNotConnected}</p>
      ) : (
        <PlanBuilder
          key={date}
          lang={lang}
          data={data}
          today={now.date}
          nowMin={now.minutes}
          labels={dict.plan}
          nextDayLabel={dict.common.nextDay}
        />
      )}
      <p className="text-xs text-slate-500">{dict.plan.note}</p>
    </div>
  );
}
