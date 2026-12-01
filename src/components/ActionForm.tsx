"use client";

import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/app/actions";

type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

export function ActionForm({
  action,
  children,
  submit = "Guardar",
  className = "",
  resetOnSuccess = false,
}: {
  action: Action;
  children: React.ReactNode;
  submit?: string;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={run} className={`space-y-4 ${className}`}>
      {children}
      <div className="flex items-center gap-3 pt-1">
        <button className="btn" disabled={pending}>
          {pending ? "Guardando…" : submit}
        </button>
        {state?.ok && <span className="text-[13px] text-up">{state.ok}</span>}
        {state?.error && <span className="text-[13px] text-down">{state.error}</span>}
      </div>
    </form>
  );
}
