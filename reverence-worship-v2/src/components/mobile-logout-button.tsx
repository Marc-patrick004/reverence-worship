"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";

export function MobileLogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    try {
      await fetch("/logout", { method: "POST" });
    } finally {
      router.replace("/login");
    }
  }

  return (
    <button type="button" disabled={pending} onClick={() => void logout()} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white text-sm font-bold text-red-600 shadow-sm active:bg-red-50 disabled:opacity-60">
      <LogOut className="size-4" aria-hidden />Log out
    </button>
  );
}
