import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * 사용자 화면용 서버 클라이언트 (anon 키, RLS로 PROD·검증 데이터만 조회).
 * 환경 변수가 없으면 null — 화면은 "데이터 연결 전" 상태를 표시한다.
 */
export function getPublicClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}
