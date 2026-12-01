import Link from "next/link";
import Form from "next/form";
import { prisma } from "@/lib/prisma";
import { communityAdminRoles, communityPath, requireCommunityAdmin } from "../access";
import { MemberAccess } from "./member-access";

const pageSize = 30;

export async function CommunityMembers({ member, memberAfter, chatParams }: {
  member?: string;
  memberAfter?: string;
  chatParams: URLSearchParams;
}) {
  await requireCommunityAdmin();
  const query = typeof member === "string" ? member.trim().slice(0, 100) : "";
  const after = Number(memberAfter);
  const paginated = Number.isInteger(after) && after > 0 && after <= 2147483647;
  const members = await prisma.user.findMany({
    where: {
      status: "active",
      id: paginated ? { gt: after } : undefined,
      OR: query ? [
        { name: { contains: query, mode: "insensitive" } },
        { email: { contains: query, mode: "insensitive" } },
      ] : undefined,
    },
    orderBy: { id: "asc" },
    take: pageSize + 1,
    select: {
      id: true, name: true, email: true,
      communityMembership: { select: { access: true } },
      roles: { select: { role: { select: { name: true } } } },
    },
  });
  const visible = members.slice(0, pageSize);
  const queryParams = new URLSearchParams(chatParams);
  queryParams.set("settings", "1");
  if (query) queryParams.set("member", query);
  const firstUrl = `${communityPath}?${queryParams}`;
  queryParams.set("memberAfter", String(visible.at(-1)?.id ?? ""));

  return (
    <section className="space-y-3">
      <h3 className="font-semibold text-slate-900">Manage community members</h3>
      <p className="text-sm text-slate-600">Muted members can still read the chat. Inactive members lose access to the chat and its attachments.</p>
      <Form action={communityPath} scroll={false} className="flex gap-2">
        <input type="hidden" name="settings" value="1" />
        {[...chatParams].map(([key, value]) => <input type="hidden" key={key} name={key} value={value} />)}
        <input type="search" name="member" defaultValue={query} maxLength={100} aria-label="Search by name or email" placeholder="Search by name or email" className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base" />
        <button className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white">Search</button>
      </Form>
      <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {visible.map((member) => {
          const admin = member.roles.some(({ role }) => communityAdminRoles.includes(role.name));
          const access = member.communityMembership?.access ?? "allowed";
          return (
            <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4">
              <div className="min-w-0">
                <p className="break-words font-semibold text-slate-900">{member.name}</p>
                <p className="break-all text-sm text-slate-600">{member.email}</p>
                <p className="mt-1 text-xs font-medium text-indigo-800">{admin ? "Administrator" : { allowed: "Active in chat", muted: "Muted", removed: "Inactive in chat" }[access]}</p>
              </div>
              {!admin && <MemberAccess userId={member.id} access={access} />}
            </li>
          );
        })}
        {!visible.length && <li className="p-5 text-sm text-slate-600">No members found.</li>}
      </ul>
      <div className="flex flex-wrap gap-4 text-sm font-semibold text-indigo-800">
        {paginated && <Link href={firstUrl} scroll={false} className="hover:underline">First page</Link>}
        {members.length > pageSize && <Link href={`${communityPath}?${queryParams}`} scroll={false} className="hover:underline">Next page</Link>}
      </div>
    </section>
  );
}
