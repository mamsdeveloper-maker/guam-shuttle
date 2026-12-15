import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { LOCALES, negotiateLocale } from "@/i18n/config";
import { isAdminPath, requiresAdminLogin } from "@/domain/admin/admin-paths";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 관리자 화면: 언어 경로 없음(한국어). 세션 쿠키를 갱신하고, 로그인하지 않았으면 화면을 그리기 전에 로그인으로 보낸다.
  // 관리자 등록·2단계 인증·역할 판정은 각 화면(requireAdmin)과 DB RLS가 한다.
  if (isAdminPath(pathname)) {
    return refreshAdminSession(request);
  }

  const hasLocale = LOCALES.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
  if (hasLocale) return;

  const locale = negotiateLocale(request.headers.get("accept-language"));
  request.nextUrl.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(request.nextUrl);
}

async function refreshAdminSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          for (const { name, value } of toSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
        },
      },
    },
  );
  const { data } = await supabase.auth.getUser();
  if (!data.user && requiresAdminLogin(request.nextUrl.pathname)) {
    const login = request.nextUrl.clone();
    login.pathname = "/admin/login";
    login.search = "";
    const redirect = NextResponse.redirect(login);
    // 갱신·삭제된 세션 쿠키를 리다이렉트 응답에도 옮긴다
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  return response;
}

export const config = {
  // API, Next 내부 파일, 정적 파일은 제외
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
