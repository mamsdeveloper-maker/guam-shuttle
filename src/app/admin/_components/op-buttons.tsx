"use client";
import { startTransition, useActionState } from "react";
import type { ActionState } from "../_lib/action-state";

/** 숨은 값 + 작업 버튼 여러 개 (예: 게시/보관, 운행편 지우기) */
export function OpButtons({
  action,
  fields,
  ops,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  fields: Record<string, string>;
  ops: { op: string; label: string; disabled?: boolean; danger?: boolean; confirm?: string }[];
}) {
  const [state, run, pending] = useActionState(action, {});
  const submit = (op: string, confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    const data = new FormData();
    for (const [k, v] of Object.entries(fields)) data.set(k, v);
    data.set("op", op);
    startTransition(() => run(data));
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      {ops.map((o) => (
        <button
          key={o.op}
          type="button"
          disabled={pending || o.disabled}
          onClick={() => submit(o.op, o.confirm)}
          className={`min-h-11 rounded-md px-3 text-sm font-semibold disabled:opacity-40 ${o.danger ? "border border-red-300 text-red-700 hover:bg-red-50" : "bg-teal-700 text-white hover:bg-teal-800"}`}
        >
          {o.label}
        </button>
      ))}
      {state.error && <span role="alert" className="text-sm text-red-700">{state.error}</span>}
      {state.ok && <span role="status" className="text-sm text-teal-700">{state.ok}</span>}
    </div>
  );
}
