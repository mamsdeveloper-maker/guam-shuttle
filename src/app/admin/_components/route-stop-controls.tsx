"use client";
import { startTransition, useActionState } from "react";
import { changeRouteStop } from "../_lib/actions";

/** 정차 한 줄의 위/아래/빼기 버튼 */
export function RouteStopControls({ directionId, id, isFirst, isLast }: { directionId: string; id: string; isFirst: boolean; isLast: boolean }) {
  const [state, action, pending] = useActionState(changeRouteStop, {});
  const run = (op: "up" | "down" | "remove") => {
    if (op === "remove" && !confirm("이 정차를 노선에서 뺄까요?")) return;
    const data = new FormData();
    data.set("direction_id", directionId);
    data.set("id", id);
    data.set("op", op);
    startTransition(() => action(data));
  };
  const btn = "min-h-11 min-w-11 rounded-md border border-slate-300 px-2 text-sm hover:bg-slate-50 disabled:opacity-40";
  return (
    <div className="flex items-center gap-1">
      <button type="button" className={btn} disabled={pending || isFirst} onClick={() => run("up")} aria-label="위로">↑</button>
      <button type="button" className={btn} disabled={pending || isLast} onClick={() => run("down")} aria-label="아래로">↓</button>
      <button type="button" className={`${btn} text-red-700`} disabled={pending} onClick={() => run("remove")}>빼기</button>
      {state.error && <span role="alert" className="text-xs text-red-700">{state.error}</span>}
    </div>
  );
}
