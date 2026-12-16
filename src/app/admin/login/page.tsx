import { ActionForm, Field, inputClass } from "../_components/action-form";
import { signIn } from "../_lib/actions";
import { PasswordInput } from "../_components/password-input";

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-sm rounded-xl bg-white p-6 shadow-sm">
      <h1 className="mb-1 text-xl font-bold">관리자 로그인</h1>
      <p className="mb-4 text-sm text-slate-600">초대받은 관리자만 로그인할 수 있습니다. 로그인 후 2단계 인증을 진행합니다.</p>
      <ActionForm action={signIn} submitLabel="로그인">
        <Field label="이메일">
          <input name="email" type="email" autoComplete="username" required className={inputClass} />
        </Field>
        <Field label="비밀번호">
          <PasswordInput name="password" autoComplete="current-password" />
        </Field>
      </ActionForm>
    </div>
  );
}
