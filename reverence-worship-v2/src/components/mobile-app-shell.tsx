"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Bell,
  BookOpen,
  ChartLine,
  ClipboardList,
  FileText,
  Gavel,
  Gauge,
  HandCoins,
  HandHeart,
  Home,
  ListMusic,
  Lock,
  MailOpen,
  Megaphone,
  MessageCircle,
  Menu,
  Music,
  Settings,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ADMIN_NOTIFICATIONS_CHANGED_EVENT } from "@/lib/admin-notification-events";
import type { MobileModuleIcon } from "@/lib/mobile-modules";

const icons: Record<MobileModuleIcon, LucideIcon> = {
  bible: BookOpen,
  giving: HandCoins,
  forms: FileText,
  songs: ListMusic,
  announcements: Megaphone,
  chat: MessageCircle,
  permission: MailOpen,
  performance: BarChart3,
  family: Home,
  parent: UserCheck,
  finance: ChartLine,
  music: Music,
  intercession: HandHeart,
  social: ClipboardList,
  discipline: Gavel,
  plans: ClipboardList,
  users: Users,
  permissions: Lock,
  settings: Settings,
};

export const moduleTints: Record<MobileModuleIcon, string> = {
  bible: "bg-blue-100 text-blue-700",
  giving: "bg-emerald-100 text-emerald-700",
  forms: "bg-violet-100 text-violet-700",
  songs: "bg-orange-100 text-orange-700",
  announcements: "bg-sky-100 text-sky-700",
  chat: "bg-pink-100 text-pink-700",
  permission: "bg-amber-100 text-amber-700",
  performance: "bg-teal-100 text-teal-700",
  family: "bg-rose-100 text-rose-700",
  parent: "bg-indigo-100 text-indigo-700",
  finance: "bg-emerald-100 text-emerald-700",
  music: "bg-orange-100 text-orange-700",
  intercession: "bg-purple-100 text-purple-700",
  social: "bg-cyan-100 text-cyan-700",
  discipline: "bg-red-100 text-red-700",
  plans: "bg-lime-100 text-lime-700",
  users: "bg-slate-200 text-slate-700",
  permissions: "bg-slate-200 text-slate-700",
  settings: "bg-slate-200 text-slate-700",
};

export function MobileIconBadge({ icon, className = "size-12" }: { icon: MobileModuleIcon; className?: string }) {
  const Icon = icons[icon];
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-2xl ${moduleTints[icon]} ${className}`}>
      <Icon className="size-6" aria-hidden />
    </span>
  );
}

type Tab = { label: string; href: string; icon: LucideIcon; match: (pathname: string) => boolean; badge?: number };

export function MobileAppShell({
  canReadBible,
  canViewGiving,
  children,
}: Readonly<{ canReadBible: boolean; canViewGiving: boolean; children: React.ReactNode }>) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  const loadUnread = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (!response.ok) return;
      const result = await response.json() as { ok: boolean; unreadCount: number };
      if (result.ok) setUnread(result.unreadCount);
    } catch {
      // The badge is optional, so a failed refresh is ignored.
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadUnread(), 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadUnread();
    }, 45_000);
    window.addEventListener(ADMIN_NOTIFICATIONS_CHANGED_EVENT, loadUnread);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
      window.removeEventListener(ADMIN_NOTIFICATIONS_CHANGED_EVENT, loadUnread);
    };
  }, [loadUnread]);

  const tabs: Tab[] = [
    { label: "Home", href: "/m", icon: Gauge, match: (path) => path === "/m" },
    ...(canReadBible ? [{ label: "Bible", href: "/admin/bible", icon: BookOpen, match: () => false }] : []),
    ...(canViewGiving ? [{ label: "Giving", href: "/admin/contributions", icon: HandCoins, match: () => false }] : []),
    { label: "Alerts", href: "/m/alerts", icon: Bell, match: (path) => path.startsWith("/m/alerts"), badge: unread },
    { label: "More", href: "/m/more", icon: Menu, match: (path) => path.startsWith("/m/more") },
  ];

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <main className="mx-auto w-full max-w-xl px-4 pb-28 pt-[calc(1rem+env(safe-area-inset-top))]">{children}</main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        <ul className="mx-auto flex max-w-xl">
          {tabs.map((tab) => {
            const active = tab.match(pathname);
            const Icon = tab.icon;
            return (
              <li key={tab.label} className="flex-1">
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold active:bg-slate-100 ${active ? "text-emerald-700" : "text-slate-500"}`}
                >
                  <span className={`relative flex h-7 w-12 items-center justify-center rounded-full transition ${active ? "bg-emerald-100" : ""}`}>
                    <Icon className="size-5" aria-hidden />
                    {tab.badge ? (
                      <span className="absolute -right-0.5 -top-1 flex min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] leading-4 text-white">
                        {tab.badge > 9 ? "9+" : tab.badge}
                      </span>
                    ) : null}
                  </span>
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
