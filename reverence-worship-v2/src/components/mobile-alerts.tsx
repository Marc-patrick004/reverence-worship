"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { BellOff, CheckCheck } from "lucide-react";
import {
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
  type AdminNotification,
} from "@/app/admin/notifications/actions";
import { ADMIN_NOTIFICATIONS_CHANGED_EVENT } from "@/lib/admin-notification-events";

function timeAgo(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 2880) return "Yesterday";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(value));
}

export function MobileAlertsList({ limit, showMarkAll = false }: { limit?: number; showMarkAll?: boolean }) {
  const [items, setItems] = useState<AdminNotification[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/notifications", { cache: "no-store" });
      const result = await response.json() as { ok: boolean; notifications: AdminNotification[] };
      if (!response.ok || !result.ok) throw new Error("load failed");
      setItems(result.notifications);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => void load(), 0);
    window.addEventListener(ADMIN_NOTIFICATIONS_CHANGED_EVENT, load);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener(ADMIN_NOTIFICATIONS_CHANGED_EVENT, load);
    };
  }, [load]);

  function markRead(item: AdminNotification) {
    if (item.readAt) return;
    setItems((current) => current?.map((entry) => (entry.id === item.id ? { ...entry, readAt: new Date().toISOString() } : entry)) ?? null);
    startTransition(async () => {
      await markAdminNotificationRead(item.type, item.sourceId);
      window.dispatchEvent(new Event(ADMIN_NOTIFICATIONS_CHANGED_EVENT));
    });
  }

  function markAll() {
    setItems((current) => current?.map((entry) => ({ ...entry, readAt: entry.readAt ?? new Date().toISOString() })) ?? null);
    startTransition(async () => {
      await markAllAdminNotificationsRead();
      window.dispatchEvent(new Event(ADMIN_NOTIFICATIONS_CHANGED_EVENT));
    });
  }

  if (failed && !items) {
    return (
      <div className="rounded-2xl bg-white p-6 text-center text-sm text-slate-600 shadow-sm">
        Could not load alerts.
        <button type="button" onClick={() => void load()} className="ml-2 font-semibold text-emerald-700">Try again</button>
      </div>
    );
  }
  if (!items) {
    return <div className="space-y-2">{[0, 1, 2].map((key) => <div key={key} className="h-20 animate-pulse rounded-2xl bg-slate-200" />)}</div>;
  }
  if (!items.length) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
        <BellOff className="size-8 text-slate-300" aria-hidden />
        You are all caught up.
      </div>
    );
  }

  const visible = limit ? items.slice(0, limit) : items;
  const hasUnread = items.some((item) => !item.readAt);

  return (
    <div className="space-y-2">
      {showMarkAll && hasUnread ? (
        <button type="button" disabled={pending} onClick={markAll} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-semibold text-white active:bg-emerald-700 disabled:opacity-60">
          <CheckCheck className="size-4" aria-hidden />Mark all as read
        </button>
      ) : null}
      {visible.map((item) => (
        <Link
          key={item.id}
          href={item.link}
          onClick={() => markRead(item)}
          className="flex gap-3 rounded-2xl bg-white p-4 shadow-sm active:bg-slate-50"
        >
          <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${item.readAt ? "bg-transparent" : "bg-emerald-500"}`} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className={`block text-sm ${item.readAt ? "font-medium text-slate-700" : "font-bold text-slate-900"}`}>{item.title}</span>
            <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500">{item.message}</span>
            <span className="mt-1 block text-[11px] text-slate-400">{timeAgo(item.createdAt)}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
