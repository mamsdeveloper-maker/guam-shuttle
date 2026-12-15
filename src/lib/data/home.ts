import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getPublicClient } from "@/lib/supabase/public-client";
import { makeTranslator } from "./public";
import { eligibilityStatus, JCB_CARD } from "@/domain/eligibility";
import { toGuamLocal } from "@/domain/time/guam-time";
import type { VerificationStatus } from "@/domain/verification/visibility";
import type { Locale } from "@/i18n/config";

export interface ShuttleSummary {
  id: string;
  code: string;
  name: string;
  colorHex: string | null;
  verificationStatus: VerificationStatus;
  verifiedAt: string | null;
  /** 지금 JCB 카드로 무료 탑승이 가능한 셔틀 */
  jcbFree: boolean;
}

export interface NoticeSummary {
  id: string;
  title: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  publishAt: string;
}

export type HomeData =
  | { connected: false }
  | { connected: true; shuttles: ShuttleSummary[]; notices: NoticeSummary[] };

/** 관리자 화면의 저장 액션이 updateTag("public-data")로 무효화한다. */
export async function getHomeData(locale: Locale): Promise<HomeData> {
  "use cache";
  cacheTag("public-data");
  // 공지 게시·종료 시각이 반영되도록 짧게 둔다 (저장 시에는 updateTag로 즉시 무효화)
  cacheLife("minutes");
  const db = getPublicClient();
  if (!db) return { connected: false };

  const [shuttles, notices, elig] = await Promise.all([
    db.from("shuttle").select("id, code, name, color_hex, verification_status, verified_at").order("code"),
    db.from("notice").select("id, title, severity, publish_at").order("publish_at", { ascending: false }).limit(5),
    db.from("shuttle_eligibility").select("shuttle_id, condition_type, effective_from, effective_to"),
  ]);
  if (shuttles.error) throw shuttles.error;
  if (notices.error) throw notices.error;

  const today = toGuamLocal(new Date()).date;
  const t = await makeTranslator(db, locale, [...shuttles.data.map((s) => s.id), ...notices.data.map((n) => n.id)]);

  return {
    connected: true,
    shuttles: shuttles.data.map((s) => ({
      id: s.id,
      code: s.code,
      name: t(s.id, "name", s.name, true)!.value,
      colorHex: s.color_hex,
      verificationStatus: s.verification_status,
      verifiedAt: s.verified_at,
      jcbFree: (elig.data ?? []).some((e) => e.shuttle_id === s.id && e.condition_type === JCB_CARD && eligibilityStatus(e.effective_from, e.effective_to, today) === "active"),
    })),
    notices: notices.data.map((n) => ({
      id: n.id,
      title: t(n.id, "title", n.title)!.value,
      severity: n.severity,
      publishAt: n.publish_at,
    })),
  };
}
