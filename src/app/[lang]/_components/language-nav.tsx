"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LOCALES, type Locale } from "@/i18n/config";

const NAMES = { ko: "한국어", en: "English", ja: "日本語" } as const;
const CODES = { ko: "KO", en: "EN", ja: "JA" } as const;

/**
 * 국기 (SVG). Windows 는 국기 이모지를 글자로 보여 주므로 직접 그린다.
 * 한국어=대한민국, English=미국(괌이 속한 나라), 日本語=일본
 */
function Flag({ locale }: { locale: Locale }) {
  return (
    <svg viewBox="0 0 24 16" width="24" height="16" aria-hidden className="shrink-0 rounded-[2px] ring-1 ring-slate-300">
      {locale === "ko" && (
        <>
          <rect width="24" height="16" fill="#fff" />
          <path d="M8.5 8a3.5 3.5 0 0 1 7 0z" fill="#cd2e3a" />
          <path d="M8.5 8a3.5 3.5 0 0 0 7 0z" fill="#0047a0" />
          <circle cx="10.25" cy="8" r="1.75" fill="#cd2e3a" transform="translate(0 0)" />
          <circle cx="13.75" cy="8" r="1.75" fill="#0047a0" />
          <g fill="#000">
            <path d="M3 3.2l2.2-1.4.5.8-2.2 1.4zM4.2 4.9l2.2-1.4.5.8-2.2 1.4z" />
            <path d="M18.8 2.6l2.2 1.4-.5.8-2.2-1.4zM17.6 4.3l2.2 1.4-.5.8-2.2-1.4z" />
            <path d="M3 12.8l2.2 1.4.5-.8-2.2-1.4zM4.2 11.1l2.2 1.4.5-.8-2.2-1.4z" />
            <path d="M18.8 13.4l2.2-1.4-.5-.8-2.2 1.4zM17.6 11.7l2.2-1.4-.5-.8-2.2 1.4z" />
          </g>
        </>
      )}
      {locale === "en" && (
        <>
          <rect width="24" height="16" fill="#fff" />
          {[0, 2, 4, 6, 8, 10, 12].map((i) => (
            <rect key={i} y={(i * 16) / 13} width="24" height={16 / 13} fill="#b22234" />
          ))}
          <rect width="10.5" height="8.6" fill="#3c3b6e" />
          <g fill="#fff">
            {[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => <circle key={`${r}${c}`} cx={1.8 + c * 2.4 + (r % 2) * 1.2} cy={1.6 + r * 2.4} r="0.5" />))}
          </g>
        </>
      )}
      {locale === "ja" && (
        <>
          <rect width="24" height="16" fill="#fff" />
          <circle cx="12" cy="8" r="4.5" fill="#bc002d" />
        </>
      )}
    </svg>
  );
}

/** 언어 선택 콤보박스. 언어를 바꿔도 보던 화면(셔틀·정류장 상세)을 유지한다 */
export function LanguageNav({ lang, label }: { lang: Locale; label: string }) {
  const pathname = usePathname();
  const rest = pathname.replace(/^\/(ko|en|ja)(?=\/|$)/, "");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative shrink-0 text-sm">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${NAMES[lang]}`}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2 font-medium text-slate-700 hover:bg-slate-50"
      >
        <Flag locale={lang} />
        <span>{CODES[lang]}</span>
        <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden className={`transition ${open ? "rotate-180" : ""}`}>
          <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul role="listbox" aria-label={label} className="absolute right-0 top-full z-20 mt-1 min-w-36 overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-lg">
          {LOCALES.map((l) => (
            <li key={l} role="option" aria-selected={l === lang}>
              <Link
                href={`/${l}${rest}`}
                hrefLang={l}
                aria-current={l === lang ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={`flex min-h-11 items-center gap-2 px-3 ${l === lang ? "bg-teal-50 font-semibold text-teal-800" : "text-slate-700 hover:bg-slate-50"}`}
              >
                <Flag locale={l} />
                <span>{NAMES[l]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
