import Form from "next/form";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ManagementNav } from "../management-nav";
import { requireGuestManager } from "./access";
import { GuestActionNotices, GuestRequestControls } from "./request-controls";

const guestPath = "/admin/users/guests";
const pageSize = 30;
const date = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "Africa/Johannesburg" });
const statusColors = {
  pending: "bg-amber-100 text-amber-900",
  approved: "bg-emerald-100 text-emerald-900",
  rejected: "bg-red-100 text-red-900",
};
const columnHeading = "px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500";

export default async function GuestsPage({ searchParams }: {
  searchParams: Promise<{ q?: string; status?: string; before?: string }>;
}) {
  await requireGuestManager();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const status = params.status === "pending" || params.status === "approved" || params.status === "rejected" ? params.status : undefined;
  const before = Number(params.before);
  const paginated = Number.isInteger(before) && before > 0 && before <= 2147483647;
  const requests = await prisma.communityGuestRequest.findMany({
    where: {
      status,
      id: paginated ? { lt: before } : undefined,
      OR: q ? [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
      ] : undefined,
    },
    orderBy: { id: "desc" },
    take: pageSize + 1,
    include: { reviewedBy: { select: { name: true } } },
  });
  const visible = requests.slice(0, pageSize);
  const first = new URLSearchParams();
  if (q) first.set("q", q);
  if (status) first.set("status", status);
  const next = new URLSearchParams(first);
  if (visible.length) next.set("before", String(visible.at(-1)?.id));

  return (
    <div className="grid gap-3 lg:grid-cols-[8rem_minmax(0,1fr)]">
      <ManagementNav guests />
      <section className="min-w-0 space-y-4">
        <Form action={guestPath} className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <label className="min-w-48 flex-1 text-sm font-medium text-slate-700">Search guests
            <input name="q" type="search" defaultValue={q} maxLength={120} placeholder="Name, email, or phone" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
          </label>
          <label className="text-sm font-medium text-slate-700">Status
            <select name="status" defaultValue={status ?? ""} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-base">
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>
          <button className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Search</button>
        </Form>
        <GuestActionNotices>
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
            <table className="w-full min-w-[42rem] divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className={columnHeading}>Guest / Email</th>
                  <th scope="col" className={columnHeading}>Phone</th>
                  <th scope="col" className={columnHeading}>Status</th>
                  <th scope="col" className={columnHeading} aria-sort="descending">Registered</th>
                  <th scope="col" className={`${columnHeading} w-36`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {visible.map((request) => (
                  <tr key={request.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-linear-to-r from-blue-500 to-blue-700 text-xs font-bold text-white">
                          {request.name.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join("").toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="break-words text-sm font-medium text-gray-900">{request.name}</p>
                          <p className="break-all text-xs text-gray-500">{request.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{request.phone}</td>
                    <td className="px-4 py-3"><span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${statusColors[request.status]}`}>{request.status}</span></td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">{date.format(request.createdAt)}</td>
                    <td className="px-4 py-3">
                      <GuestRequestControls
                        id={request.id}
                        status={request.status}
                        name={request.name}
                        email={request.email}
                        phone={request.phone}
                        details={request.details}
                        review={request.reviewedAt ? `Reviewed ${date.format(request.reviewedAt)}${request.reviewedBy ? ` by ${request.reviewedBy.name}` : ""}` : null}
                      />
                    </td>
                  </tr>
                ))}
                {!visible.length && <tr><td colSpan={5} className="p-6 text-center text-sm text-slate-600">No guest requests found.</td></tr>}
              </tbody>
            </table>
          </div>
        </GuestActionNotices>
        <div className="flex gap-4 text-sm font-semibold text-blue-800">
          {paginated && <Link href={first.size ? `${guestPath}?${first}` : guestPath} className="hover:underline">First page</Link>}
          {requests.length > pageSize && <Link href={`${guestPath}?${next}`} className="hover:underline">Older requests</Link>}
        </div>
      </section>
    </div>
  );
}
