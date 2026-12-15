"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LOCALES, type Locale } from "@/i18n/config";

const LABELS = { ko: "한국어", en: "English", ja: "日本語" } as const;

/** 언어를 바꿔도 보던 화면(셔틀·정류장 상세)을 유지한다 */
export function LanguageNav({ lang, label }: { lang: Locale; label: string }) {
  const pathname = usePathname();
  const rest = pathname.replace(/^\/(ko|en|ja)(?=\/|$)/, "");
  return (
    <nav aria-label={label} className="flex shrink-0 gap-1 text-sm">
      {LOCALES.map((l) => (
        <Link
          key={l}
          href={`/${l}${rest}`}
          hrefLang={l}
          aria-current={l === lang ? "page" : undefined}
          className={`whitespace-nowrap rounded-md px-2 py-2 ${l === lang ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-100"}`}
        >
          {LABELS[l]}
        </Link>
      ))}
    </nav>
  );
}
