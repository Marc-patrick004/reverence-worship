"use client";

import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  ChartLine,
  ChevronDown,
  ClipboardList,
  FileText,
  Gavel,
  Gauge,
  HandCoins,
  HandHeart,
  Home,
  Lock,
  ListMusic,
  LogOut,
  Menu,
  Megaphone,
  MessageCircle,
  MailOpen,
  Music,
  Settings,
  UserCheck,
  User,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
  type AdminNotification,
} from "@/app/admin/notifications/actions";
import {
  OPEN_PROFILE_MODAL_EVENT,
  ProfileModalTrigger,
  type ProfileModalData,
} from "@/components/profile-modal-trigger";

const ProfileModal = dynamic(() => import("@/components/profile-modal").then((module) => module.ProfileModal), {
  loading: () => <p role="status" className="fixed bottom-24 left-1/2 z-[160] -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm text-white">Opening profile…</p>,
});
import { ADMIN_NOTIFICATION_NAVIGATION_EVENT, ADMIN_NOTIFICATIONS_CHANGED_EVENT } from "@/lib/admin-notification-events";
import { hasSuperAdminRole } from "@/lib/system-account-rules";

type AdminUser = {
  name: string;
  email: string;
  avatarUrl?: string | null;
  roles: string[];
  permissions: string[];
  isParent?: boolean;
  profile: ProfileModalData;
};

type NavItem = {
  label: string;
  href: string;
  page: string;
  feature?: string;
  anyFeatures?: string[];
  icon: LucideIcon;
  active?: boolean;
  memberOnly?: boolean;
  availableToAll?: boolean;
};

const navGroups: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "",
    items: [
      { label: "Dashboard", href: "/admin/dashboard", page: "dashboard", icon: Gauge },
      { label: "My Performance", href: "/admin/performance", page: "performance", icon: BarChart3, memberOnly: true },
      { label: "My Contribution", href: "/admin/contributions", page: "contributions", icon: HandCoins, memberOnly: true },
      { label: "My Family", href: "/admin/family", page: "family", icon: Home, memberOnly: true },
      { label: "Read Bible", href: "/admin/bible", page: "intercession", feature: "read-bible", icon: BookOpen },
      { label: "Forms", href: "/admin/forms", page: "intercession", anyFeatures: ["submit-forms", "create-forms", "manage-forms", "edit-forms", "view-submissions", "view-results", "view-reports", "export-reports"], icon: FileText },
      { label: "Playlists & Songs", href: "/admin/music?tab=playlist", page: "music-ministry", feature: "view-playlists", icon: ListMusic },
      { label: "Announcements", href: "/admin/announcements", page: "announcements", feature: "view", icon: Megaphone },
      { label: "Community Chat", href: "/admin/community", page: "community", icon: MessageCircle, availableToAll: true },
      { label: "Permission Request", href: "/admin/discipline?tab=permission", page: "discipline", feature: "view-own-permission-requests", icon: MailOpen },
      { label: "Parent Dashboard", href: "/admin/parent", page: "parent", feature: "view", icon: UserCheck },
      { label: "User Management", href: "/admin/users", page: "users", icon: Users },
      { label: "Music and Evangelism DPT", href: "/admin/music", page: "music-ministry", feature: "view", icon: Music },
      { label: "Intercession & Spiritual DPT", href: "/admin/intercession", page: "intercession", feature: "view", icon: HandHeart },
      { label: "Social Fellowship DPT", href: "/admin/social-fellowship", page: "social-fellowship", feature: "view", icon: ClipboardList },
      { label: "Discipline DPT", href: "/admin/discipline", page: "discipline", feature: "view", icon: Gavel },
      { label: "Financial DPT", href: "/admin/finance", page: "finance", feature: "view", icon: ChartLine },
      { label: "Action Plans", href: "/admin/action-plans", page: "reports", feature: "view", icon: ClipboardList },
      { label: "Permission Manager", href: "/admin/permissions", page: "permissions", icon: Lock },
      { label: "Settings", href: "/admin/settings", page: "settings", icon: Settings },
    ],
  },
];

const mobileNavItems = [
  { label: "Home", href: "/admin/dashboard", page: "dashboard", icon: Gauge },
  { label: "Bible", href: "/admin/bible", page: "intercession", feature: "read-bible", icon: BookOpen },
  { label: "Playlists & Songs", href: "/admin/music?tab=playlist", page: "music-ministry", feature: "view-playlists", icon: ListMusic },
  { label: "Giving", href: "/admin/contributions", page: "contributions", icon: HandCoins },
  { label: "Progress", href: "/admin/performance", page: "performance", icon: BarChart3 },
  { label: "Settings", href: "/admin/settings", page: "settings", icon: Settings },
];

const SESSION_PING_MS = 60 * 1000;

function hasPagePermission(permissions: string[], page: string) {
  return permissions.includes("*") || permissions.some((permission) => permission.startsWith(`${page}.`));
}

function hasNavPermission(permissions: string[], item: NavItem) {
  if (item.availableToAll) return true;
  if (item.anyFeatures) {
    return permissions.includes("*") || item.anyFeatures.some((feature) => permissions.includes(`${item.page}.${feature}`));
  }
  return item.feature
    ? permissions.includes("*") || permissions.includes(`${item.page}.${item.feature}`)
    : hasPagePermission(permissions, item.page);
}

function navGroupsForPermissions(permissions: string[], roles: string[], isParent: boolean) {
  const superAdmin = hasSuperAdminRole(roles);
  return navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (superAdmin && item.memberOnly) return false;
        if (item.page === "parent") {
          if (superAdmin) return false;
          const privilegedRole = roles.some((role) => role.toLowerCase() === "admin");
          return hasNavPermission(permissions, item) && (isParent || privilegedRole || roles.some((r) => r.toLowerCase() === "parent"));
        }

        return hasNavPermission(permissions, item);
      }),
    }))
    .filter((group) => group.items.length > 0);
}

export function AdminShell({
  user,
  sessionLifetimeMinutes,
  children,
}: Readonly<{
  user: AdminUser;
  sessionLifetimeMinutes: number;
  children: React.ReactNode;
}>) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const header = headerRef.current;
    const shell = header?.closest<HTMLElement>(".admin-app");
    if (!header || !shell) return;
    const updateHeight = () => shell.style.setProperty("--admin-header-height", `${header.getBoundingClientRect().height}px`);
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  const lastActivityRef = useRef(0);
  const activitySincePingRef = useRef(true);
  const loggingOutRef = useRef(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const closeProfile = useCallback(() => setProfileOpen(false), []);
  const visibleNavGroups = navGroupsForPermissions(user.permissions, user.roles, !!user.isParent);
  const visibleMobileNavItems = mobileNavItems.filter((item) =>
    visibleNavGroups.some((group) => group.items.some((navItem) => navItem.href === item.href)),
  ).slice(0, 4);
  const canViewAnnouncementsPage = hasPagePermission(user.permissions, "announcements");
  const currentUrl = `${pathname}${searchParams.size ? `?${searchParams.toString()}` : ""}`;
  const currentPageTitle =
    pathname === "/admin/users/guests"
      ? "Guest Management"
      : pathname.startsWith("/admin/probation")
      ? "Discipline DPT"
      : visibleNavGroups
      .flatMap((group) => group.items)
      .filter((item) => {
        const itemPath = item.href.split("?")[0];
        return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
      })
      .sort((a, b) => {
        const exactDifference = Number(currentUrl === b.href) - Number(currentUrl === a.href);
        if (exactDifference) return exactDifference;
        const queryDifference = Number(!b.href.includes("?")) - Number(!a.href.includes("?"));
        return queryDifference || b.href.length - a.href.length;
      })[0]?.label ?? "Reverence Worship";

  const notificationRequestPending = useRef(false);
  const loadNotifications = useCallback(async ({ silent = false }: { silent?: boolean } = {}) => {
    if (notificationRequestPending.current) return;
    notificationRequestPending.current = true;
    setNotificationError(null);
    if (!silent) setPending(true);
    try {
      const response = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (!response.ok) throw new Error("Notifications could not be loaded.");
      const result = await response.json() as { ok: boolean; notifications: AdminNotification[]; unreadCount: number };
      if (result.ok) {
        setNotifications(result.notifications);
        setUnreadCount(result.unreadCount);
        setNotificationsLoaded(true);
      } else {
        setNotificationError("Could not load notifications.");
      }
    } catch (error) {
      console.error("Unable to refresh notifications", error);
      setNotificationError("Could not load notifications. They will retry automatically.");
    } finally {
      notificationRequestPending.current = false;
      if (!silent) setPending(false);
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadNotifications(), 0);
    return () => window.clearTimeout(timeout);
  }, [loadNotifications]);

  useEffect(() => {
    const reloadNotifications = () => void loadNotifications({ silent: true });
    window.addEventListener(ADMIN_NOTIFICATIONS_CHANGED_EVENT, reloadNotifications);
    return () => window.removeEventListener(ADMIN_NOTIFICATIONS_CHANGED_EVENT, reloadNotifications);
  }, [loadNotifications]);

  useEffect(() => {
    const refreshNotifications = () => {
      if (document.visibilityState === "visible") {
        void loadNotifications({ silent: true });
      }
    };
    const interval = window.setInterval(refreshNotifications, 45_000);
    document.addEventListener("visibilitychange", refreshNotifications);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshNotifications);
    };
  }, [loadNotifications]);

  useEffect(() => {
    const openProfile = () => {
      setProfileOpen(true);
      setMobileOpen(false);
      setUserMenuOpen(false);
      setNotificationOpen(false);
    };
    window.addEventListener(OPEN_PROFILE_MODAL_EVENT, openProfile);
    return () => window.removeEventListener(OPEN_PROFILE_MODAL_EVENT, openProfile);
  }, []);

  useEffect(() => {
    const markActive = () => {
      lastActivityRef.current = Date.now();
      activitySincePingRef.current = true;
    };

    markActive();

    const logoutForIdle = async () => {
      if (loggingOutRef.current) return;
      loggingOutRef.current = true;
      try {
        await fetch("/logout", { method: "POST" });
      } finally {
        router.replace("/login");
      }
    };

    const refreshSession = async () => {
      if (!activitySincePingRef.current) return;
      activitySincePingRef.current = false;
      try {
        const response = await fetch("/api/session/ping", {
          method: "POST",
          cache: "no-store",
        });

        if (response.status === 401) {
          await logoutForIdle();
        } else if (!response.ok) {
          activitySincePingRef.current = true;
        }
      } catch {
        activitySincePingRef.current = true;
      }
    };

    const events: Array<keyof WindowEventMap> = ["click", "keydown", "mousemove", "scroll", "touchstart"];
    events.forEach((eventName) => window.addEventListener(eventName, markActive, { passive: true }));

    const interval = window.setInterval(() => {
      const idleFor = Date.now() - lastActivityRef.current;
      if (idleFor >= sessionLifetimeMinutes * 60 * 1000) {
        void logoutForIdle();
        return;
      }

      void refreshSession();
    }, SESSION_PING_MS);

    void refreshSession();

    return () => {
      events.forEach((eventName) => window.removeEventListener(eventName, markActive));
      window.clearInterval(interval);
    };
  }, [router, sessionLifetimeMinutes]);

  function openNotificationDropdown() {
    const shouldLoadNotifications = !notificationOpen && !notificationsLoaded;
    setNotificationOpen((current) => !current);
    setUserMenuOpen(false);

    if (shouldLoadNotifications) {
      window.setTimeout(() => void loadNotifications(), 0);
    }
  }

  async function handleNotificationClick(notification: AdminNotification) {
    setNotificationOpen(false);
    setNotifications((current) => current.filter((item) => item.id !== notification.id));
    setUnreadCount((current) => Math.max(0, current - (notification.readAt ? 0 : 1)));
    const markRead = markAdminNotificationRead(notification.type, notification.sourceId);
    window.dispatchEvent(new CustomEvent(ADMIN_NOTIFICATION_NAVIGATION_EVENT, { detail: { link: notification.link } }));
    router.push(notification.link);
    try {
      await markRead;
    } catch {
      setNotificationError("The notification opened, but it could not be marked as read.");
    }
  }

  async function handleNotificationDismiss(notification: AdminNotification) {
    setNotifications((current) => current.filter((item) => item.id !== notification.id));
    setUnreadCount((current) => Math.max(0, current - (notification.readAt ? 0 : 1)));
    try {
      await markAdminNotificationRead(notification.type, notification.sourceId);
    } catch {
      setNotificationError("Could not dismiss the notification. Please try again.");
      await loadNotifications({ silent: true });
    }
  }

  async function handleMarkAllRead() {
    setPending(true);
    try {
      await markAllAdminNotificationsRead();
      await loadNotifications();
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="admin-app min-h-screen bg-[#f3f4f6] text-gray-900">
      {(userMenuOpen || notificationOpen || mobileOpen) && (
        <button
          className="fixed inset-0 z-30 cursor-default"
          type="button"
          aria-label="Close menu"
          onClick={() => {
            setUserMenuOpen(false);
            setNotificationOpen(false);
            setMobileOpen(false);
          }}
        />
      )}

      <button
        className={`admin-overlay ${mobileOpen ? "active" : ""}`}
        type="button"
        aria-label="Close menu"
        onClick={() => setMobileOpen(false)}
      />

      <aside
        className={`admin-sidebar ${collapsed ? "collapsed" : ""} ${
          mobileOpen ? "open" : ""
        }`}
      >
        <div className="flex min-h-0 flex-1 flex-col bg-white">
          <div className="flex flex-shrink-0 items-center gap-3 bg-gradient-to-r from-blue-700 to-blue-600 px-4 py-4">
            <Image
              src="/logo.png"
              alt="Reverence Worship"
              width={42}
              height={42}
              className="h-10 w-auto object-contain"
              priority
            />
            <h2 className="sidebar-logo-text text-md font-bold text-white">
              Reverence <br />Worship Team
            </h2>
          </div>

          <nav className="admin-sidebar-nav flex-1 overflow-y-auto px-3 py-3">
            {visibleNavGroups.map((group) => (
              <div key={group.label} className="admin-nav-group">
                <p className="admin-nav-heading">{group.label}</p>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const className = `admin-nav-item ${
                      pathname === item.href
                      || pathname.startsWith(`${item.href}/`)
                      || (item.page === "discipline" && pathname.startsWith("/admin/probation"))
                        ? "active"
                        : ""
                    }`;
                    const content = (
                      <>
                        <item.icon className="admin-nav-icon" aria-hidden="true" />
                        <span>{item.label}</span>
                      </>
                    );

                    return item.page === "profile" ? (
                      <ProfileModalTrigger key={item.href} className={`${className} w-full`} onOpen={() => setMobileOpen(false)}>
                        {content}
                      </ProfileModalTrigger>
                    ) : (
                      <Link key={item.href} href={item.href} className={className} onClick={() => setMobileOpen(false)}>
                        {content}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="user-info-footer mt-auto flex-shrink-0 border-t border-gray-200 px-3 py-4">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-full bg-gray-200">
                <User className="size-4 text-gray-500" aria-hidden="true" />
              </div>
              <div className="user-info-text min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-800">{user.name}</p>
              </div>
              <form action="/logout" method="post">
                <button
                  className="text-gray-400 transition hover:text-red-500"
                  type="submit"
                  aria-label="Sign out"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </aside>

      <div className={`admin-main-content min-h-screen ${collapsed ? "expanded" : ""}`}>
        <header ref={headerRef} className="admin-top-header sticky top-0 z-40 bg-white shadow-sm">
          <div className="flex items-center justify-between px-6 py-4">
            <div className="flex items-center gap-4">
              <button
                className="admin-sidebar-toggle hidden text-gray-600 hover:text-gray-800 lg:inline-flex"
                type="button"
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                onClick={() => setCollapsed((current) => !current)}
              >
                <Menu className="size-5" aria-hidden="true" />
              </button>
              <h1 className="text-2xl font-bold text-gray-800">{currentPageTitle}</h1>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 text-sm font-semibold text-blue-700 transition hover:border-blue-300 hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                aria-label="Back to Home Page"
                title="Back to Home Page"
              >
                <Home className="size-4" aria-hidden="true" />
                <span className="hidden md:inline">Back to Home Page</span>
              </Link>

              <div className="relative z-40">
                <button
                  className="admin-notification-bell relative text-gray-600 hover:text-gray-800"
                  type="button"
                  aria-label="Notifications"
                  onClick={openNotificationDropdown}
                >
                  <Bell className="size-5" aria-hidden="true" />
                  {unreadCount > 0 ? (
                    <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white ring-2 ring-white">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  ) : null}
                </button>

                {notificationOpen && (
                  <div className="admin-notification-dropdown">
                    <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
                      <h4 className="font-semibold text-gray-800">Notifications</h4>
                      {unreadCount > 0 ? (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-xs font-semibold text-blue-600 hover:text-blue-800"
                          disabled={pending}
                        >
                          Mark all read
                        </button>
                      ) : null}
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {pending && !notificationsLoaded ? (
                        <div className="px-5 py-8 text-center text-gray-400">
                          <Bell className="mx-auto mb-2 size-8 opacity-50" aria-hidden="true" />
                          <p className="text-sm">Loading notifications...</p>
                        </div>
                      ) : notificationError ? (
                        <div className="px-5 py-8 text-center text-red-500">
                          <Bell className="mx-auto mb-2 size-8 opacity-50" aria-hidden="true" />
                          <p className="text-sm">{notificationError}</p>
                        </div>
                      ) : notifications.length === 0 ? (
                        <div className="px-5 py-8 text-center text-gray-400">
                          <Bell className="mx-auto mb-2 size-8 opacity-50" aria-hidden="true" />
                          <p className="text-sm">No notifications</p>
                        </div>
                      ) : (
                        notifications.map((notification) => (
                          <div key={notification.id} className={`relative border-b border-gray-100 ${notification.readAt ? "" : "bg-blue-50/60"}`}>
                            <button type="button" className="flex w-full items-start gap-3 py-3 pl-4 pr-12 text-left transition hover:bg-gray-50/80" onClick={() => void handleNotificationClick(notification)}>
                              <NotificationTypeIcon type={notification.type} />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-gray-800">{notification.title}</span>
                                <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-gray-500">{notification.message}</span>
                                <span className="mt-1 block text-[11px] font-medium text-gray-400">{formatTimeAgo(notification.createdAt)}</span>
                              </span>
                              {!notification.readAt ? <span className="mt-2 size-2 shrink-0 rounded-full bg-blue-500" /> : null}
                            </button>
                            <button type="button" onClick={() => void handleNotificationDismiss(notification)} className="absolute right-2 top-2 inline-flex size-8 items-center justify-center rounded-lg text-gray-400 transition hover:bg-white hover:text-gray-700 hover:shadow-sm" aria-label={`Dismiss ${notification.title}`} title="Dismiss notification"><X className="size-4" aria-hidden="true" /></button>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="border-t border-gray-200 px-4 py-3 text-center">
                      <Link href={canViewAnnouncementsPage ? "/admin/announcements" : "/admin/dashboard"} className="text-sm font-semibold text-blue-600 hover:text-blue-800" onClick={() => setNotificationOpen(false)}>
                        View all announcements
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <div className="relative z-40">
                <button
                  className="flex items-center gap-4 focus:outline-none"
                  type="button"
                  aria-expanded={userMenuOpen}
                  onClick={() => {
                    setUserMenuOpen((current) => !current);
                    setNotificationOpen(false);
                  }}
                >
                  <div className="hidden text-right sm:block">
                    <p className="text-sm font-semibold text-gray-800">{user.name}</p>
                  </div>
                  <div className="relative flex size-10 items-center justify-center overflow-hidden rounded-full bg-gray-200">
                    {user.avatarUrl ? (
                      <Image src={user.avatarUrl} alt={user.name} fill sizes="40px" className="object-cover" />
                    ) : (
                      <User className="size-4 text-gray-500" aria-hidden="true" />
                    )}
                  </div>
                  <ChevronDown
                    className={`size-3 text-gray-400 transition ${userMenuOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>

                {userMenuOpen && (
                  <div className="admin-user-dropdown">
                    <ProfileModalTrigger
                      className="admin-user-dropdown-item"
                      onOpen={() => setUserMenuOpen(false)}
                    >
                      <User className="size-4 text-gray-500" aria-hidden="true" />
                      <span>My Profile</span>
                    </ProfileModalTrigger>
                    <div className="h-px bg-gray-200" />
                    <form action="/logout" method="post">
                      <button type="submit" className="admin-user-dropdown-item w-full text-left">
                        <LogOut className="size-4 text-red-500" aria-hidden="true" />
                        <span className="text-red-600">Sign Out</span>
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <div className="p-3 sm:p-6">{children}</div>
      </div>

      <nav className="admin-mobile-footer">
        {visibleMobileNavItems.map((item) => {
          const content = (
            <>
              <item.icon className="size-5" aria-hidden="true" />
              <span>{item.label}</span>
            </>
          );

          return item.page === "profile" ? (
            <ProfileModalTrigger key={item.href} className="admin-mobile-footer-item" onOpen={() => setMobileOpen(false)}>
              {content}
            </ProfileModalTrigger>
          ) : (
            <Link key={item.href} href={item.href} className="admin-mobile-footer-item" onClick={() => setMobileOpen(false)}>
              {content}
            </Link>
          );
        })}
        <button
          type="button"
          className={`admin-mobile-footer-item admin-mobile-footer-menu ${mobileOpen ? "active" : ""}`}
          onClick={() => setMobileOpen((current) => !current)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
        >
          <Menu className="size-5" aria-hidden="true" />
          <span>Menu</span>
        </button>
      </nav>

      {profileOpen && <ProfileModal
        profile={user.profile}
        open={profileOpen}
        canEdit={user.permissions.includes("*") || user.permissions.includes("profile.edit")}
        onClose={closeProfile}
      />}
    </main>
  );
}

function NotificationTypeIcon({ type }: { type: AdminNotification["type"] }) {
  const config: Record<AdminNotification["type"], { icon: LucideIcon; className: string }> = {
    notification: { icon: Bell, className: "bg-blue-100 text-blue-600" },
    announcement: { icon: Megaphone, className: "bg-blue-100 text-blue-600" },
    form: { icon: ClipboardList, className: "bg-purple-100 text-purple-600" },
    pending_user: { icon: UserCheck, className: "bg-green-100 text-green-600" },
    task: { icon: ClipboardList, className: "bg-amber-100 text-amber-600" },
    permission: { icon: Gavel, className: "bg-red-100 text-red-600" },
    expense_approval: { icon: HandCoins, className: "bg-emerald-100 text-emerald-600" },
    expense_status: { icon: HandCoins, className: "bg-blue-100 text-blue-600" },
  };
  const item = config[type];
  const Icon = item.icon;

  return (
    <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${item.className}`}>
      <Icon className="size-4" aria-hidden="true" />
    </span>
  );
}

function formatTimeAgo(value: string) {
  const created = new Date(value).getTime();
  const diffSeconds = Math.max(0, Math.floor((Date.now() - created) / 1000));

  if (diffSeconds < 60) return "Just now";

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} minute${diffMinutes === 1 ? "" : "s"} ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;

  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}
