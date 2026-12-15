"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getBrowserClient } from "@/lib/supabase/browser";
import { inputClass } from "../_components/action-form";

type Phase =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | { kind: "enroll"; factorId: string; qr: string; secret: string }
  | { kind: "verify"; factorId: string }
  | { kind: "error"; message: string };

export function MfaPanel() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const db = getBrowserClient();
    (async () => {
      const { data: user } = await db.auth.getUser();
      if (!user.user) return setPhase({ kind: "signed-out" });
      const { data: aal } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel === "aal2") return router.replace("/admin");

      const { data: factors, error: listError } = await db.auth.mfa.listFactors();
      if (listError) return setPhase({ kind: "error", message: listError.message });
      const verified = factors.totp.find((f) => f.status === "verified");
      if (verified) return setPhase({ kind: "verify", factorId: verified.id });

      // 미완료 등록이 남아 있으면 정리 후 새로 등록
      for (const f of factors.all.filter((f) => f.status === "unverified")) {
        await db.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data: enrolled, error: enrollError } = await db.auth.mfa.enroll({ factorType: "totp", friendlyName: `admin-${Date.now()}` });
      if (enrollError) return setPhase({ kind: "error", message: enrollError.message });
      setPhase({ kind: "enroll", factorId: enrolled.id, qr: enrolled.totp.qr_code, secret: enrolled.totp.secret });
    })();
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (phase.kind !== "enroll" && phase.kind !== "verify") return;
    setBusy(true);
    setError(null);
    const db = getBrowserClient();
    const { error: verifyError } = await db.auth.mfa.challengeAndVerify({ factorId: phase.factorId, code: code.trim() });
    setBusy(false);
    if (verifyError) return setError("코드가 맞지 않습니다. 인증 앱의 최신 6자리 코드를 입력하세요.");
    router.replace("/admin");
    router.refresh();
  }

  if (phase.kind === "loading") return <p className="text-sm text-slate-600">확인 중…</p>;
  if (phase.kind === "signed-out") {
    return <p className="text-sm">먼저 <Link href="/admin/login" className="text-teal-700 underline">로그인</Link>하세요.</p>;
  }
  if (phase.kind === "error") return <p role="alert" className="text-sm text-red-700">{phase.message}</p>;

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {phase.kind === "enroll" ? (
        <>
          <p className="text-sm text-slate-700">인증 앱(Google Authenticator 등)으로 QR 코드를 스캔한 뒤 6자리 코드를 입력하세요.</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- Supabase가 주는 data URL SVG */}
          <img src={phase.qr} alt="2단계 인증 등록 QR 코드" className="mx-auto h-48 w-48" />
          <p className="break-all text-xs text-slate-500">수동 입력 키: {phase.secret}</p>
        </>
      ) : (
        <p className="text-sm text-slate-700">인증 앱의 6자리 코드를 입력하세요.</p>
      )}
      <input
        value={code}
        onChange={(e) => setCode(e.target.value)}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        required
        aria-label="인증 코드"
        className={inputClass}
      />
      <button type="submit" disabled={busy} className="min-h-11 rounded-md bg-teal-700 px-4 font-semibold text-white disabled:opacity-50">
        {busy ? "확인 중…" : "확인"}
      </button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  );
}
