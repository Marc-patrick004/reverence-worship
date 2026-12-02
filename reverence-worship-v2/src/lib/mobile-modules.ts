export type MobileModuleIcon =
  | "bible"
  | "giving"
  | "forms"
  | "songs"
  | "announcements"
  | "chat"
  | "permission"
  | "performance"
  | "family"
  | "parent"
  | "finance"
  | "music"
  | "intercession"
  | "social"
  | "discipline"
  | "plans"
  | "users"
  | "permissions"
  | "settings";

export type MobileModule = {
  label: string;
  href: string;
  icon: MobileModuleIcon;
  page: string;
  feature?: string;
  anyFeatures?: string[];
  memberOnly?: boolean;
  availableToAll?: boolean;
  group: "personal" | "department";
};

const formFeatures = ["submit-forms", "create-forms", "manage-forms", "edit-forms", "view-submissions", "view-results", "view-reports", "export-reports"];

export const mobileModules: MobileModule[] = [
  { label: "Read Bible", href: "/admin/bible", icon: "bible", page: "intercession", feature: "read-bible", group: "personal" },
  { label: "My Giving", href: "/admin/contributions", icon: "giving", page: "contributions", memberOnly: true, group: "personal" },
  { label: "Forms", href: "/admin/forms", icon: "forms", page: "intercession", anyFeatures: formFeatures, group: "personal" },
  { label: "Songs", href: "/admin/music?tab=playlist", icon: "songs", page: "music-ministry", feature: "view-playlists", group: "personal" },
  { label: "Announcements", href: "/admin/announcements", icon: "announcements", page: "announcements", feature: "view", group: "personal" },
  { label: "Community Chat", href: "/admin/community", icon: "chat", page: "community", availableToAll: true, group: "personal" },
  { label: "Permission Request", href: "/admin/discipline?tab=permission", icon: "permission", page: "discipline", feature: "view-own-permission-requests", group: "personal" },
  { label: "My Progress", href: "/admin/performance", icon: "performance", page: "performance", memberOnly: true, group: "personal" },
  { label: "My Family", href: "/admin/family", icon: "family", page: "family", memberOnly: true, group: "personal" },
  { label: "Parent Dashboard", href: "/admin/parent", icon: "parent", page: "parent", feature: "view", group: "personal" },
  { label: "Finance", href: "/admin/finance", icon: "finance", page: "finance", feature: "view", group: "department" },
  { label: "Music & Evangelism", href: "/admin/music", icon: "music", page: "music-ministry", feature: "view", group: "department" },
  { label: "Intercession", href: "/admin/intercession", icon: "intercession", page: "intercession", feature: "view", group: "department" },
  { label: "Social Fellowship", href: "/admin/social-fellowship", icon: "social", page: "social-fellowship", feature: "view", group: "department" },
  { label: "Discipline", href: "/admin/discipline", icon: "discipline", page: "discipline", feature: "view", group: "department" },
  { label: "Action Plans", href: "/admin/action-plans", icon: "plans", page: "reports", feature: "view", group: "department" },
  { label: "Users", href: "/admin/users", icon: "users", page: "users", group: "department" },
  { label: "Permissions", href: "/admin/permissions", icon: "permissions", page: "permissions", group: "department" },
  { label: "Settings", href: "/admin/settings", icon: "settings", page: "settings", group: "department" },
];

function allowed(permissions: string[], module: MobileModule) {
  if (module.availableToAll) return true;
  if (permissions.includes("*")) return true;
  if (module.anyFeatures) return module.anyFeatures.some((feature) => permissions.includes(`${module.page}.${feature}`));
  if (module.feature) return permissions.includes(`${module.page}.${module.feature}`);
  return permissions.some((permission) => permission.startsWith(`${module.page}.`));
}

export function mobileModulesFor(permissions: string[], roles: string[], isParent: boolean) {
  const superAdmin = roles.some((role) => role.toLowerCase() === "super-admin");
  const privileged = roles.some((role) => ["admin", "parent"].includes(role.toLowerCase()));
  return mobileModules.filter((module) => {
    if (superAdmin && module.memberOnly) return false;
    if (module.page === "parent") return !superAdmin && allowed(permissions, module) && (isParent || privileged);
    return allowed(permissions, module);
  });
}
