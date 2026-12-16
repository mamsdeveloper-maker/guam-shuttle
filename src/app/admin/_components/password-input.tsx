"use client";
import { useState } from "react";
import { inputClass } from "./action-form";

/** 눈 아이콘으로 입력한 값을 보이거나 숨길 수 있는 비밀번호 입력란 */
export function PasswordInput({ name, autoComplete }: { name: string; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative block">
      <input name={name} type={show ? "text" : "password"} autoComplete={autoComplete} required
        autoCapitalize="none" spellCheck={false} className={`${inputClass} w-full !pr-11 [&::-ms-reveal]:hidden [&::-ms-clear]:hidden`} />
      <button type="button" onClick={() => setShow(!show)} aria-pressed={show}
        aria-label={show ? "비밀번호 숨기기" : "비밀번호 보기"}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-teal-700">
        <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {show && <path d="M4 4l16 16" />}
        </svg>
      </button>
    </span>
  );
}
