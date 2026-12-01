"use client";

import { useActionState } from "react";
import { communityAttachmentRetentionDays } from "@/lib/community-attachment-retention";
import { clearCommunityChat, updateChatPolicy } from "./actions";

export function ChatPolicy({ adminsOnly, reactionsDisabled }: { adminsOnly: boolean; reactionsDisabled: boolean }) {
  const [result, save, pending] = useActionState(async (previous: string | null, form: FormData) => {
    try {
      return (await updateChatPolicy(previous, form)) ?? "Settings saved.";
    } catch {
      return "Unable to save settings. Try again.";
    }
  }, null);
  const [clearResult, clear, clearing] = useActionState(async (previous: string | null, form: FormData) => {
    try {
      return (await clearCommunityChat(previous, form)) ?? "Chat cleared.";
    } catch {
      return "Unable to clear the chat. Try again.";
    }
  }, null);
  const fieldClass = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-base text-slate-900";

  return (
    <div className="space-y-4">
      <form action={save} className="space-y-3 rounded-xl border border-slate-200 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">Who can post and reply
            <select name="posting" key={String(adminsOnly)} defaultValue={adminsOnly ? "admins" : "members"} className={fieldClass}>
              <option value="members">All active members</option>
              <option value="admins">Administrators only</option>
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Emoji reactions
            <select name="reactions" key={String(reactionsDisabled)} defaultValue={reactionsDisabled ? "disabled" : "enabled"} className={fieldClass}>
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </select>
          </label>
        </div>
        <button disabled={pending} className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Save settings</button>
        {result && <p role="status" className="text-sm text-slate-700">{result}</p>}
      </form>
      <div className="space-y-2 rounded-xl border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900">Chat history</h3>
        <p className="text-sm text-slate-600">All attachments, including photos, videos, and documents, expire {communityAttachmentRetentionDays} days after sending. Messages and captions stay in the chat.</p>
        <a href="/admin/community/export" download className="inline-block rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-indigo-800 hover:bg-indigo-50">Export chats</a>
        <p className="text-sm text-slate-600">Downloads a JSON transcript with messages, replies, reactions, and attachment names.</p>
        <details className="border-t border-slate-200 pt-3">
          <summary className="cursor-pointer text-sm font-semibold text-red-700">Clear chats for everyone</summary>
          <form action={clear} className="mt-3 space-y-2">
            <p className="text-sm text-slate-700">This permanently deletes chat messages, replies, reactions, and attached files.</p>
            <label className="block text-sm font-medium text-slate-800">Type CLEAR to confirm
              <input name="confirmation" required pattern="CLEAR" autoComplete="off" className={fieldClass} />
            </label>
            <button disabled={clearing} className="rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Clear chats</button>
          </form>
        </details>
        {clearResult && <p role="status" className="text-sm text-slate-700">{clearResult}</p>}
      </div>
    </div>
  );
}
