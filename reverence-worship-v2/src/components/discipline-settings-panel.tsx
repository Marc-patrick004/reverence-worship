"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { membershipTypeLabel } from "@/lib/membership-types";

const modules = [
  { field: "includeInAttendance", label: "Attendance" },
  { field: "includeInDiscipline", label: "Discipline" },
  { field: "allowPermissionRequests", label: "Permissions" },
] as const;

const filters = [
  { field: "membershipType", label: "Membership type" },
  { field: "gender", label: "Gender" },
  { field: "status", label: "Account status" },
  { field: "maritalStatus", label: "Marital status" },
] as const;

type ModuleField = (typeof modules)[number]["field"];
type FilterField = (typeof filters)[number]["field"];
type SelectedFilters = Partial<Record<FilterField, string[]>>;
type Member = { id: number; name: string } & Record<FilterField, string | null> & Record<ModuleField, boolean>;

const endpoint = "/api/admin/discipline/settings";
const controlClass = "rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:opacity-50";

function filterValue(member: Member, field: FilterField) {
  return member[field]?.trim().toLowerCase() || "";
}

function matchesFilters(member: Member, selectedFilters: SelectedFilters) {
  return filters.every(({ field }) => {
    const selected = selectedFilters[field];
    return !selected?.length || selected.includes(filterValue(member, field));
  });
}

export function DisciplineSettingsPanel() {
  const router = useRouter();
  const [saved, setSaved] = useState<Member[] | null>(null);
  const [editableFields, setEditableFields] = useState<ModuleField[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [module, setModule] = useState<ModuleField>(modules[0].field);
  const [selectedFilters, setSelectedFilters] = useState<SelectedFilters>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal });
        if (response.status === 403) {
          setError("You do not have access to manage member settings.");
          return;
        }
        if (!response.ok) throw new Error();
        const data: { fields: ModuleField[]; members: Member[] } = await response.json();
        setEditableFields(data.fields);
        setSaved(data.members);
        setMembers(data.members);
      } catch {
        if (!controller.signal.aborted) setError("Could not load member settings.");
      }
    }
    void load();
    return () => controller.abort();
  }, [loadAttempt]);

  const canEdit = editableFields.includes(module);
  const matching = members.filter((member) => matchesFilters(member, selectedFilters));
  const matchingIds = new Set(matching.map(({ id }) => id));
  const canUseMatchingOnly = matching.length > 0
    && members.some((member) => member[module] !== matchingIds.has(member.id));
  const changes = saved ? members.flatMap((member, index) => {
    const fields = modules.filter(({ field }) => member[field] !== saved[index][field]);
    return fields.length ? [{ id: member.id, ...Object.fromEntries(fields.map(({ field }) => [field, member[field]])) }] : [];
  }) : [];

  function selectMembers(ids: Set<number>, checked: boolean) {
    setMessage("");
    setMembers((current) => current.map((member) => ids.has(member.id) ? { ...member, [module]: checked } : member));
  }

  function useMatchingOnly() {
    setMessage("");
    setMembers((current) => current.map((member) => ({
      ...member,
      [module]: matchingIds.has(member.id),
    })));
  }

  function toggleFilter(field: FilterField, value: string, checked: boolean) {
    const selected = selectedFilters[field] ?? [];
    const nextFilters = {
      ...selectedFilters,
      [field]: checked ? [...selected, value] : selected.filter((option) => option !== value),
    };
    setSelectedFilters(nextFilters);
    if (canEdit && !saving) {
      setMessage("");
      setMembers((current) => current.map((member) => ({
        ...member,
        [module]: matchesFilters(member, nextFilters),
      })));
    }
  }

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setError(result?.error ?? "Could not save member settings. Try again.");
        return;
      }
      setSaved(members);
      setMessage("Member settings saved.");
      router.refresh();
    } catch {
      setError("Could not save member settings. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
      <h3 className="text-lg font-bold text-gray-900">Member Module Settings</h3>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
      {!saved ? (
        error ? <button type="button" className={controlClass} onClick={() => { setError(""); setLoadAttempt((attempt) => attempt + 1); }}>Retry</button>
          : <p role="status" className="text-sm text-gray-500">Loading member settings…</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 border-b border-gray-200">
            {modules.map(({ field, label }) => (
              <button key={field} type="button" aria-pressed={module === field} onClick={() => setModule(field)}
                className={`border-b-2 px-3 py-2 text-sm font-medium ${module === field ? "border-blue-600 text-blue-700" : "border-transparent text-gray-600"}`}>
                {label} ({members.filter((member) => member[field]).length})
              </button>
            ))}
          </div>
          {!canEdit && <p className="text-sm text-gray-600">You have read-only access to selections in this module.</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {filters.map(({ field, label }) => {
              const options = [...new Set(members.map((member) => filterValue(member, field)))].sort();
              return (
                <fieldset key={field} className="min-w-0 rounded-lg border border-gray-200 px-3 pb-3">
                  <legend className="px-1 text-sm font-medium text-gray-700">{label}</legend>
                  <div className="grid gap-2 pt-1">
                    {options.map((value) => (
                      <label key={value} className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                        <input
                          type="checkbox"
                          className="size-4 shrink-0 accent-blue-600"
                          checked={selectedFilters[field]?.includes(value) ?? false}
                          disabled={saving}
                          onChange={(event) => toggleFilter(field, value, event.target.checked)}
                        />
                        {field === "membershipType"
                          ? membershipTypeLabel(value)
                          : value ? value[0].toUpperCase() + value.slice(1).replaceAll("_", " ") : "Not specified"}
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={controlClass} disabled={!canEdit || saving || !matching.some((member) => !member[module])}
              onClick={() => selectMembers(matchingIds, true)}>Select matching</button>
            <button type="button" className={controlClass} disabled={!canEdit || saving || !matching.some((member) => member[module])}
              onClick={() => selectMembers(matchingIds, false)}>Deselect matching</button>
            <button type="button" className={controlClass} disabled={!canEdit || saving || !canUseMatchingOnly}
              onClick={useMatchingOnly}>Use matching members only</button>
            <button type="button" className={controlClass} onClick={() => setSelectedFilters({})}>Clear filters</button>
            <span className="text-sm text-gray-600">{matching.length} of {members.length} members shown</span>
          </div>
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {matching.length === 0 && <p className="py-3 text-sm text-gray-600">No members match the filters.</p>}
            {matching.map((member) => (
              <label key={member.id} className={`flex items-center gap-3 rounded-lg border p-3 text-sm ${member[module] ? "border-blue-100 bg-blue-50 text-blue-900" : "border-gray-200 text-gray-900"}`}>
                <input type="checkbox" checked={member[module]} disabled={!canEdit || saving}
                  onChange={(event) => selectMembers(new Set([member.id]), event.target.checked)} />
                {member.name}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-200 pt-4">
            <span aria-live="polite" className="mr-auto text-sm text-gray-600">
              {changes.length ? `Unsaved changes for ${changes.length} ${changes.length === 1 ? "member" : "members"}.` : "No unsaved member changes."}
            </span>
            <button type="button" className={controlClass} disabled={saving || !changes.length}
              onClick={() => { setMembers(saved); setError(""); }}>Cancel</button>
            <button type="button" disabled={saving || !changes.length} onClick={save}
              className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50">
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
