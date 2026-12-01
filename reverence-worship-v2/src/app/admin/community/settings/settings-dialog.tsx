"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

export function SettingsDialog({ closeHref, children }: { closeHref: string; children: ReactNode }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const panel = dialog.current;
    panel?.showModal();
    return () => panel?.close();
  }, []);

  function dismiss() {
    router.replace(closeHref, { scroll: false });
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="community-settings-title"
      onCancel={(event) => { event.preventDefault(); dismiss(); }}
      className="m-auto max-h-[min(90dvh,52rem)] w-[calc(100%-1.5rem)] max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/45"
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
        <h2 id="community-settings-title" className="text-lg font-bold">Community settings</h2>
        <button type="button" onClick={dismiss} aria-label="Close community settings" className="grid size-10 place-items-center rounded-lg text-slate-700 hover:bg-slate-100"><X size={19} aria-hidden="true" /></button>
      </header>
      <div className="space-y-5 p-4 sm:p-5">{children}</div>
    </dialog>
  );
}
