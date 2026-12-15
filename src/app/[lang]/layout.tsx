import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Gowun_Dodum, Jua, M_PLUS_Rounded_1c, Nunito } from "next/font/google";
import "../globals.css";
import { getDictionary } from "./dictionaries";
import { LOCALES, hasLocale } from "@/i18n/config";
import { LanguageNav } from "./_components/language-nav";

const nunito = Nunito({ subsets: ["latin", "latin-ext"], variable: "--font-nunito", display: "swap" });
const gowun = Gowun_Dodum({ weight: "400", subsets: ["latin"], variable: "--font-gowun", display: "swap" });
const jua = Jua({ weight: "400", subsets: ["latin"], variable: "--font-jua", display: "swap" });
const mplus = M_PLUS_Rounded_1c({ weight: ["400", "500", "700"], subsets: ["latin"], variable: "--font-mplus", display: "swap" });

export async function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.meta.title, description: dict.meta.description };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f766e",
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <html lang={lang} className={`${nunito.variable} ${gowun.variable} ${jua.variable} ${mplus.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col text-slate-900">
        <header className="sky-header sticky top-0 z-10">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3">
            <Link href={`/${lang}`} className="truncate font-[family-name:var(--font-jua)] text-lg text-white drop-shadow-[0_1px_4px_rgba(0,80,140,0.4)] sm:text-xl">
              {dict.meta.title}
            </Link>
            {/* 상세 화면 경로는 요청 시점에 정해지므로 Suspense로 감싼다 (대체 화면은 빈 자리) */}
            <Suspense fallback={<div className="h-10 w-20 shrink-0" />}>
              <LanguageNav lang={lang} label={dict.nav.language} />
            </Suspense>
          </div>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
