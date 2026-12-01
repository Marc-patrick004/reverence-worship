"use client";

import { createContext, useContext, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { X } from "lucide-react";
import type { CommunityGuestStatus } from "@/generated/prisma/enums";
import { ActionNotice } from "@/components/action-notice";
import { useAppDialog } from "@/components/app-dialog-provider";
import { manageGuestRequest } from "./actions";

type GuestNotice = { message: string; tone: "success" | "error" };
const GuestNoticeContext = createContext<(notice: GuestNotice) => void>(() => {});

export function GuestActionNotices({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<GuestNotice | null>(null);
  return (
    <GuestNoticeContext.Provider value={setNotice}>
      {notice && <ActionNotice {...notice} onClose={() => setNotice(null)} />}
      {children}
    </GuestNoticeContext.Provider>
  );
}

export function GuestRequestControls({ id, status, name, email, phone, details, review }: {
  id: number;
  status: CommunityGuestStatus;
  name: string;
  email: string;
  phone: string;
  details: string;
  review: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const { confirm } = useAppDialog();
  const showNotice = useContext(GuestNoticeContext);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <select
        aria-label={`Action for ${name}`}
        value=""
        disabled={pending}
        onChange={async (event) => {
          const action = event.target.value;
          if (action === "view") {
            dialog.current?.showModal();
            return;
          }
          if (action !== "approved" && action !== "rejected" && action !== "delete") return;
          if (action === "delete" && !await confirm({
            title: "Delete guest request",
            message: `Permanently delete the request from ${name}?`,
            confirmLabel: "Delete request",
            tone: "danger",
          })) return;
          const form = new FormData();
          form.set("action", action);
          startTransition(async () => {
            try {
              const error = await manageGuestRequest(id, status, form);
              showNotice(error
                ? { tone: "error", message: error }
                : { tone: "success", message: `Guest request ${action === "delete" ? "deleted" : action}.` });
            } catch {
              showNotice({ tone: "error", message: "Unable to update this request. Try again." });
            }
          });
        }}
        className="w-full min-w-28 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs text-slate-800 disabled:opacity-50"
      >
        <option value="">{pending ? "Updating…" : "Action"}</option>
        <option value="view">View details</option>
        {status !== "approved" && <option value="approved">Approve</option>}
        {status !== "rejected" && <option value="rejected">Reject</option>}
        <option value="delete">Delete</option>
      </select>
      <dialog ref={dialog} aria-labelledby={titleId} className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-900/45">
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="break-words font-semibold">{name}</h2>
          <form method="dialog">
            <button aria-label="Close guest details" className="grid size-8 place-items-center rounded-md hover:bg-slate-100"><X size={17} aria-hidden="true" /></button>
          </form>
        </div>
        <p className="break-all text-sm text-slate-600">{email}</p>
        <p className="break-words text-sm text-slate-600">{phone}</p>
        {review && <p className="mt-3 text-sm text-slate-600">{review}</p>}
        <p className="mt-3 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{details || "No additional details provided."}</p>
      </dialog>
    </>
  );
}
