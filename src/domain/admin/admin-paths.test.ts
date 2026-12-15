import { describe, expect, it } from "vitest";
import { isAdminPath, requiresAdminLogin } from "./admin-paths";

describe("admin paths", () => {
  it("관리자 경로만 판정", () => {
    expect(isAdminPath("/admin")).toBe(true);
    expect(isAdminPath("/admin/stops/1")).toBe(true);
    expect(isAdminPath("/administrator")).toBe(false);
    expect(isAdminPath("/ko/admin")).toBe(false);
  });
  it("로그인 화면만 로그인 없이 허용", () => {
    expect(requiresAdminLogin("/admin/login")).toBe(false);
    expect(requiresAdminLogin("/admin/login/")).toBe(false);
    expect(requiresAdminLogin("/admin")).toBe(true);
    expect(requiresAdminLogin("/admin/mfa")).toBe(true);
    expect(requiresAdminLogin("/admin/loginx")).toBe(true);
  });
});
