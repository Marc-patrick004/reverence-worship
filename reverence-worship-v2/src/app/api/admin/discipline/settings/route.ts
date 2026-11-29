import { z } from "zod";
import { getCurrentUser, getUserPermissionSet, permissionSetHas } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { excludeSuperAdminUserWhere } from "@/lib/system-account-rules";

const selection = z.object({
  id: z.number().int().positive(),
  includeInAttendance: z.boolean().optional(),
  includeInDiscipline: z.boolean().optional(),
  allowPermissionRequests: z.boolean().optional(),
});

const modulePermissions = {
  includeInAttendance: "mark-attendance",
  includeInDiscipline: "record-discipline",
  allowPermissionRequests: "approve-permission-requests",
} as const;
type ModuleField = keyof typeof modulePermissions;

async function editableFields() {
  const user = await getCurrentUser();
  if (!user) return [];
  const permissions = await getUserPermissionSet(user);
  if (!permissionSetHas(permissions, "discipline", "view")) return [];
  return (Object.keys(modulePermissions) as ModuleField[]).filter((field) =>
    permissionSetHas(permissions, "discipline", modulePermissions[field]),
  );
}

export async function GET() {
  const fields = await editableFields();
  if (!fields.length) return Response.json({ error: "Forbidden" }, { status: 403 });

  const members = await prisma.user.findMany({
    where: excludeSuperAdminUserWhere(),
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      membershipType: true,
      gender: true,
      status: true,
      maritalStatus: true,
      includeInAttendance: true,
      includeInDiscipline: true,
      allowPermissionRequests: true,
    },
  });
  return Response.json({ fields, members: members.map((member) => ({
    ...member,
    includeInAttendance: member.includeInAttendance ?? member.status === "active",
    includeInDiscipline: member.includeInDiscipline ?? member.status === "active",
    allowPermissionRequests: member.allowPermissionRequests ?? member.status === "active",
  })) });
}

export async function PATCH(request: Request) {
  const fields = await editableFields();
  if (!fields.length) return Response.json({ error: "Forbidden" }, { status: 403 });

  const parsed = z.array(selection).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid member selections" }, { status: 400 });

  const allowed = new Set<string>(["id", ...fields]);
  if (parsed.data.some((member) => Object.keys(member).some((field) => !allowed.has(field)))) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      for (const field of fields) {
        for (const enabled of [false, true]) {
          const ids = parsed.data.filter((member) => member[field] === enabled).map(({ id }) => id);
          if (!ids.length) continue;
          const result = await tx.user.updateMany({
            where: { id: { in: ids }, ...excludeSuperAdminUserWhere() },
            data: { [field]: enabled },
          });
          if (result.count !== ids.length) throw new Error("Member roster changed before save");
        }
      }
    }, { timeout: 15_000 });
  } catch (error) {
    console.error("Unable to save member module settings", error);
    return Response.json({ error: "The database could not save your selections. Your edits are still here. Try saving again." }, { status: 503 });
  }
  return Response.json({ ok: true });
}
