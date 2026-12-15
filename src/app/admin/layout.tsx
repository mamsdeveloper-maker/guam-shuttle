import type { Metadata } from "next";
import Link from "next/link";
import "../globals.css";

export const metadata: Metadata = {
  title: "관리자 | 괌 셔틀 가이드",
  robots: { index: false, follow: false },
};

const NAV = [
  { href: "/admin", label: "대시보드" },
  { href: "/admin/shuttles", label: "운영사·셔틀" },
  { href: "/admin/stops", label: "정류장·지점" },
  { href: "/admin/routes", label: "노선" },
  { href: "/admin/timetables", label: "시간표" },
  { href: "/admin/eligibility", label: "이용 혜택" },
  { href: "/admin/notices", label: "공지" },
  { href: "/admin/translations", label: "번역" },
  { href: "/admin/manual", label: "사용 설명서" },
];

/** 관리자 화면 루트 레이아웃 (한국어 전용) */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full bg-slate-100 text-slate-900">
        <header className="border-b border-slate-300 bg-slate-900 text-white">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-3">
            <Link href="/admin" className="font-bold">셔틀 가이드 관리자</Link>
            <nav className="flex flex-wrap gap-1 text-sm">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="rounded px-3 py-2 hover:bg-slate-700">{n.label}</Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
