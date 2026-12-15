import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { signOut } from "./_lib/actions";

const TABLES = [
  { table: "shuttle", label: "셔틀" },
  { table: "stop", label: "정류장" },
  { table: "stop_point", label: "승하차 지점" },
  { table: "photo", label: "사진" },
  { table: "timetable_version", label: "시간표 버전" },
  { table: "transfer_connection", label: "환승 연결" },
] as const;

const STATUSES = ["UNVERIFIED", "SOURCE_CHECKED", "FIELD_VERIFIED", "OUTDATED", "REJECTED"] as const;

export default function AdminHome() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">불러오는 중…</p>}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const { db, email, role } = await requireAdmin();

  const rows = await Promise.all(
    TABLES.map(async ({ table, label }) => {
      const counts = await Promise.all(
        STATUSES.map(async (status) => {
          const { count } = await db.from(table).select("id", { count: "exact", head: true }).eq("verification_status", status);
          return count ?? 0;
        }),
      );
      return { label, counts };
    }),
  );

  const { count: pendingNotices } = await db.from("notice_suggestion").select("id", { count: "exact", head: true }).eq("status", "PENDING");

  return (
    <div className="flex flex-col gap-6">
      {!!pendingNotices && (
        <Link href="/admin/notices" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-900">
          검토할 공지 제안이 {pendingNotices}건 있습니다. 노선·이용 기간이 바뀌었다면 사용자에게 알려 주세요 →
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">검증 현황</h1>
        <form action={signOut} className="flex items-center gap-3 text-sm text-slate-600">
          <span>{email} ({role === "ADMIN" ? "관리자" : "조회자"})</span>
          <button className="min-h-11 rounded-md border border-slate-300 bg-white px-3">로그아웃</button>
        </form>
      </div>
      <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left">
            <tr>
              <th className="p-3">데이터</th>
              <th className="p-3">미검증</th>
              <th className="p-3">출처 확인</th>
              <th className="p-3">현장 검증</th>
              <th className="p-3">재확인 필요</th>
              <th className="p-3">사용 안 함</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-t border-slate-100">
                <th className="p-3 text-left font-medium">{r.label}</th>
                {r.counts.map((c, i) => <td key={i} className="p-3 tabular-nums">{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-slate-600">
        시간표·환승은 검증되지 않으면 사용자 화면에 나타나지 않습니다. 정류장·지점·사진은 &quot;미확인&quot; 표시와 함께 보입니다.
      </p>
    </div>
  );
}
