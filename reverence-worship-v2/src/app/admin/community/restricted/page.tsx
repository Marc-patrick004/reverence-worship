import Link from "next/link";

export default function RestrictedCommunityPage() {
  return (
    <section className="mx-auto max-w-lg space-y-3 rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-slate-900">Community access removed</h2>
      <p className="text-sm text-slate-600">Contact an administrator to request access to Community Chat.</p>
      <Link href="/admin/dashboard" className="inline-block text-sm font-semibold text-indigo-800 hover:underline">Back to dashboard</Link>
    </section>
  );
}
