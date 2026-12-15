import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { createServerClient } from "@supabase/ssr";

/** 관리자 화면용: 로그인 세션(쿠키)을 쓰는 서버 클라이언트. RLS가 관리자 권한을 판정한다. */
export async function getSessionClient() {
  // 요청 시점 렌더링을 명시: Supabase Auth 내부의 Date.now()가 프리렌더 단계에서 실행되지 않도록 한다
  await connection();
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (toSet) => {
          try {
            for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
          } catch {
            // Server Component에서는 쿠키를 쓸 수 없다. 세션 갱신은 proxy가 담당한다.
          }
        },
      },
    },
  );
}
