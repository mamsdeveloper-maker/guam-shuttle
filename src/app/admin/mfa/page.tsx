import { MfaPanel } from "./mfa-panel";

/** 2단계 인증(TOTP) 등록·확인. 관리자 운영 계정은 필수 (설계 11.6) */
export default function MfaPage() {
  return (
    <div className="mx-auto max-w-sm rounded-xl bg-white p-6 shadow-sm">
      <h1 className="mb-4 text-xl font-bold">2단계 인증</h1>
      <MfaPanel />
    </div>
  );
}
