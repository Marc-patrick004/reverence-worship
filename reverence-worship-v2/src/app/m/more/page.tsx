import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { MobileIconBadge } from "@/components/mobile-app-shell";
import { MobileLogoutButton } from "@/components/mobile-logout-button";
import { getMobileSession } from "@/lib/mobile-session";
import { mobileModulesFor } from "@/lib/mobile-modules";

export const metadata = { title: "More" };

export default async function MobileMorePage() {
  const session = await getMobileSession();
  const modules = mobileModulesFor(session.permissions, session.roles, session.isParent);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">More</h1>
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <p className="font-bold">{session.name}</p>
        <p className="text-sm text-slate-500">{session.email}</p>
        <p className="mt-1 text-xs font-medium text-emerald-700">{session.roleLabels.join(" · ")}</p>
      </div>
      <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm">
        {modules.map((module) => (
          <Link key={module.href} href={module.href} className="flex items-center gap-3 p-3 active:bg-slate-50">
            <MobileIconBadge icon={module.icon} className="size-10" />
            <span className="flex-1 text-sm font-semibold">{module.label}</span>
            <ChevronRight className="size-4 text-slate-400" aria-hidden />
          </Link>
        ))}
      </div>
      <MobileLogoutButton />
    </div>
  );
}
