"use client";
import { createBrowserClient } from "@supabase/ssr";

/** 관리자 화면 브라우저 측 클라이언트 (MFA 등록, 사진 업로드). 권한은 로그인 세션 + RLS로 판정 */
export function getBrowserClient() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}
