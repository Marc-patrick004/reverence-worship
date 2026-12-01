import "server-only";
import { redirect } from "next/navigation";
import { needsGoogleProfileCompletion, requireUser } from "@/lib/auth";
import { authPathWithReturnTo } from "@/lib/auth-return-path";
import { prisma } from "@/lib/prisma";

export const communityPath = "/admin/community";
export const communityPinKey = "community_pinned_message";
export const communityPostingKey = "community_admin_only_posting";
export const communityReactionsKey = "community_reactions_disabled";
export const communityAdminRoles = ["admin", "super-admin"];

async function getCommunityAccount() {
  const user = await requireUser();
  if (user.mustChangePassword) {
    redirect(authPathWithReturnTo("/change-password", communityPath));
  }
  if (needsGoogleProfileCompletion(user)) {
    redirect(authPathWithReturnTo("/complete-profile", communityPath));
  }
  return user;
}

export async function getCommunityPolicy() {
  const settings = await prisma.systemSetting.findMany({
    where: { key: { in: [communityPostingKey, communityReactionsKey] } },
    select: { key: true, value: true },
  });
  return {
    adminsOnly: settings.some(({ key, value }) => key === communityPostingKey && value === true),
    reactionsDisabled: settings.some(({ key, value }) => key === communityReactionsKey && value === true),
  };
}

export async function requireCommunityUser() {
  const user = await getCommunityAccount();
  const canManageMembers = user.roles.some(({ role }) => communityAdminRoles.includes(role.name));
  const [policy, membership] = await Promise.all([
    getCommunityPolicy(),
    canManageMembers ? null : prisma.communityMembership.findUnique({
      where: { userId: user.id },
      select: { access: true },
    }),
  ]);
  if (membership?.access === "removed") redirect(`${communityPath}/restricted`);
  const muted = membership?.access === "muted";
  return {
    ...user, policy, canManageMembers,
    canWrite: !muted && (canManageMembers || !policy.adminsOnly),
    canReact: !muted && !policy.reactionsDisabled,
  };
}

export async function requireCommunityAdmin() {
  const user = await getCommunityAccount();
  if (!user.roles.some(({ role }) => communityAdminRoles.includes(role.name))) redirect(communityPath);
  return user;
}
