import { cache } from "react";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getCurrentUser, getUserPermissionSet, isUserParent, needsGoogleProfileCompletion } from "@/lib/auth";
import { authPathWithReturnTo, safeAuthReturnPath } from "@/lib/auth-return-path";

export const getMobileSession = cache(async () => {
  const [user, requestHeaders] = await Promise.all([getCurrentUser(), headers()]);
  const returnTo = safeAuthReturnPath(requestHeaders.get("x-reverence-return-path"));
  if (!user) redirect(authPathWithReturnTo("/login", returnTo));
  if (user.mustChangePassword) redirect(authPathWithReturnTo("/change-password", returnTo));
  if (needsGoogleProfileCompletion(user)) redirect(authPathWithReturnTo("/complete-profile", returnTo));

  const [permissionSet, isParent] = await Promise.all([getUserPermissionSet(user), isUserParent(user.id)]);
  return {
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    roles: user.roles.map((userRole) => userRole.role.name),
    roleLabels: user.roles.map((userRole) => userRole.role.displayName),
    permissions: Array.from(permissionSet),
    isParent,
  };
});
