"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { communityAdminRoles, communityPath, communityPinKey, communityPostingKey, communityReactionsKey, requireCommunityAdmin } from "../access";

export async function updateChatPolicy(_previous: string | null, form: FormData): Promise<string | null> {
  await requireCommunityAdmin();
  const posting = form.get("posting");
  const reactions = form.get("reactions");
  if ((posting !== "members" && posting !== "admins") || (reactions !== "enabled" && reactions !== "disabled")) {
    return "Choose valid posting and reaction settings.";
  }
  await prisma.$transaction([
    prisma.systemSetting.upsert({
      where: { key: communityPostingKey },
      update: { value: posting === "admins" },
      create: { key: communityPostingKey, value: posting === "admins", group: "community" },
    }),
    prisma.systemSetting.upsert({
      where: { key: communityReactionsKey },
      update: { value: reactions === "disabled" },
      create: { key: communityReactionsKey, value: reactions === "disabled", group: "community" },
    }),
  ]);
  revalidatePath(communityPath);
  return null;
}

export async function clearCommunityChat(_previous: string | null, form: FormData): Promise<string | null> {
  await requireCommunityAdmin();
  if (form.get("confirmation") !== "CLEAR") return "Type CLEAR to confirm.";
  await prisma.$transaction(async (tx) => {
    await tx.communityPost.deleteMany();
    await tx.systemSetting.deleteMany({ where: { key: communityPinKey } });
  }, { maxWait: 10000, timeout: 30000 });
  revalidatePath(communityPath);
  return null;
}

export async function changeMemberAccess(userId: number, _previous: string | null, form: FormData): Promise<string | null> {
  await requireCommunityAdmin();
  const access = form.get("access");
  if (!Number.isInteger(userId) || userId < 1 || userId > 2147483647 ||
    (access !== "allowed" && access !== "muted" && access !== "removed")) return "Choose a valid access level.";
  const member = await prisma.user.findFirst({
    where: { id: userId, status: "active", roles: { none: { role: { name: { in: communityAdminRoles } } } } },
    select: { id: true },
  });
  if (!member) return "This account’s community access cannot be changed here.";

  if (access === "allowed") {
    await prisma.communityMembership.deleteMany({ where: { userId: member.id } });
  } else {
    await prisma.communityMembership.upsert({
      where: { userId: member.id },
      create: { userId: member.id, access },
      update: { access },
    });
  }
  revalidatePath(communityPath);
  return null;
}
