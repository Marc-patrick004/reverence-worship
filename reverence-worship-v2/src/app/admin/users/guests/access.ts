import "server-only";
import { redirect } from "next/navigation";
import { needsGoogleProfileCompletion, requireUser } from "@/lib/auth";
import { authPathWithReturnTo } from "@/lib/auth-return-path";
import { communityAdminRoles } from "../../community/access";

export function canManageGuests(user: Awaited<ReturnType<typeof requireUser>>) {
  return user.roles.some(({ role }) => communityAdminRoles.includes(role.name));
}

export async function requireGuestManager() {
  const user = await requireUser();
  if (user.mustChangePassword) redirect(authPathWithReturnTo("/change-password", "/admin/users/guests"));
  if (needsGoogleProfileCompletion(user)) redirect(authPathWithReturnTo("/complete-profile", "/admin/users/guests"));
  if (!canManageGuests(user)) redirect("/admin/users");
  return user;
}
