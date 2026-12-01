"use client";

import { useActionState } from "react";
import { changeMemberAccess } from "./actions";

export function MemberAccess({ userId, access }: { userId: number; access: "allowed" | "muted" | "removed" }) {
  const [error, submit, pending] = useActionState(changeMemberAccess.bind(null, userId), null);
  const buttonClass = "rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-50";
  return (
    <form action={submit} className="flex flex-wrap items-center gap-2">
      {access !== "allowed" && <button name="access" value="allowed" disabled={pending} className={buttonClass}>Restore access</button>}
      {access === "allowed" && <button name="access" value="muted" disabled={pending} className={buttonClass}>Mute</button>}
      {access !== "removed" && <button name="access" value="removed" disabled={pending} className={`${buttonClass} text-red-700`}>Deactivate in chat</button>}
      {error && <p role="alert" className="w-full text-sm text-red-700">{error}</p>}
    </form>
  );
}
