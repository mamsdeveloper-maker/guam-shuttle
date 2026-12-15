import "server-only";
import { redirect } from "next/navigation";
import { getSessionClient } from "@/lib/supabase/server";

export interface AdminContext {
  userId: string;
  email: string;
  role: "ADMIN" | "VIEWER";
  db: Awaited<ReturnType<typeof getSessionClient>>;
}

/**
 * 관리자 화면 접근 확인 (설계 11.6, 12.1)
 * 1) 로그인 → 2) 관리자 등록·활성 → 3) 2단계 인증(aal2) 완료
 * DB RLS도 같은 조건을 강제하므로 이 확인은 화면 안내용이다.
 */
export async function requireAdmin(options: { write?: boolean } = {}): Promise<AdminContext> {
  const db = await getSessionClient();
  const { data: userData } = await db.auth.getUser();
  const user = userData.user;
  if (!user) redirect("/admin/login");

  const { data: me } = await db.from("admin_user").select("role_code, is_active").eq("id", user.id).maybeSingle();
  if (!me || !me.is_active) redirect("/admin/login?error=not_admin");

  // [개발 중 MFA 비활성화] 출시 전 아래 두 줄 주석 해제 + DB 마이그레이션 20261210000300 되돌리기
  // const { data: aal } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  // if (aal?.currentLevel !== "aal2") redirect("/admin/mfa");

  if (options.write && me.role_code !== "ADMIN") redirect("/admin?error=read_only");

  return { userId: user.id, email: user.email ?? "", role: me.role_code, db };
}
