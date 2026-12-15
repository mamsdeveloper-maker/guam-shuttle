/** 로그인 없이 열 수 있는 관리자 경로 (나머지 /admin/* 는 로그인 필요) */
const PUBLIC_ADMIN_PATHS = new Set(["/admin/login"]);

export function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function requiresAdminLogin(pathname: string): boolean {
  return isAdminPath(pathname) && !PUBLIC_ADMIN_PATHS.has(pathname.replace(/\/+$/, ""));
}
