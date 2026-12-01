import Link from "next/link";
import { UserRoundCheck, Users } from "lucide-react";

export function ManagementNav({ guests = false }: { guests?: boolean }) {
  const item = "flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-sm font-medium transition lg:justify-start lg:px-3";
  const active = "bg-blue-50 text-blue-700";
  const inactive = "text-slate-600 hover:bg-slate-50 hover:text-slate-900";
  return (
    <aside className="self-start rounded-xl border border-slate-200 bg-white p-2 shadow-sm lg:sticky lg:top-[var(--admin-header-height,72px)]">
      <nav aria-label="User and guest management" className="grid grid-cols-2 gap-1 lg:grid-cols-1">
        <Link href="/admin/users" aria-current={guests ? undefined : "page"} className={`${item} ${guests ? inactive : active}`}>
          <Users size={16} className="shrink-0" aria-hidden="true" /> Users
        </Link>
        <Link href="/admin/users/guests" aria-current={guests ? "page" : undefined} className={`${item} ${guests ? active : inactive}`}>
          <UserRoundCheck size={16} className="shrink-0" aria-hidden="true" /> Guests
        </Link>
      </nav>
    </aside>
  );
}
