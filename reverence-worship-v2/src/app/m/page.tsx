import Link from "next/link";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { MobileAlertsList } from "@/components/mobile-alerts";
import { MobileIconBadge } from "@/components/mobile-app-shell";
import { getMobileSession } from "@/lib/mobile-session";
import { mobileModulesFor } from "@/lib/mobile-modules";

export const metadata = { title: "Reverence Worship" };

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Kigali" }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default async function MobileHomePage() {
  const session = await getMobileSession();
  const modules = mobileModulesFor(session.permissions, session.roles, session.isParent);
  const personal = modules.filter((module) => module.group === "personal");
  const departments = modules.filter((module) => module.group === "department");
  const firstName = session.name.split(" ")[0];

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        {session.avatarUrl ? (
          <Image src={session.avatarUrl} alt="" width={48} height={48} className="size-12 rounded-full object-cover" />
        ) : (
          <span className="flex size-12 items-center justify-center rounded-full bg-emerald-600 text-lg font-bold text-white">{firstName.slice(0, 1).toUpperCase()}</span>
        )}
        <div className="min-w-0">
          <p className="text-sm text-slate-500">{greeting()}</p>
          <h1 className="truncate text-xl font-bold">{firstName}</h1>
        </div>
      </header>

      <section aria-labelledby="alerts-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="alerts-heading" className="text-base font-bold">Latest alerts</h2>
          <Link href="/m/alerts" className="text-sm font-semibold text-emerald-700">See all</Link>
        </div>
        <MobileAlertsList limit={3} />
      </section>

      <section aria-labelledby="quick-heading" className="space-y-3">
        <h2 id="quick-heading" className="text-base font-bold">Quick access</h2>
        <div className="grid grid-cols-2 gap-3">
          {personal.map((module) => (
            <Link key={module.href} href={module.href} className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm active:scale-[0.98] active:bg-slate-50">
              <MobileIconBadge icon={module.icon} />
              <span className="text-sm font-semibold leading-tight">{module.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {departments.length ? (
        <section aria-labelledby="dept-heading" className="space-y-3">
          <h2 id="dept-heading" className="text-base font-bold">Departments &amp; tools</h2>
          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm">
            {departments.map((module) => (
              <Link key={module.href} href={module.href} className="flex items-center gap-3 p-3 active:bg-slate-50">
                <MobileIconBadge icon={module.icon} className="size-10" />
                <span className="flex-1 text-sm font-semibold">{module.label}</span>
                <ChevronRight className="size-4 text-slate-400" aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
