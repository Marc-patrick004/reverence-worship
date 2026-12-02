import type { Viewport } from "next";
import { AppDialogProvider } from "@/components/app-dialog-provider";
import { MobileAppShell } from "@/components/mobile-app-shell";
import { getMobileSession } from "@/lib/mobile-session";
import { mobileModulesFor } from "@/lib/mobile-modules";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#047857",
};

export default async function MobileLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getMobileSession();
  const modules = mobileModulesFor(session.permissions, session.roles, session.isParent);

  return (
    <AppDialogProvider>
      <MobileAppShell
        canReadBible={modules.some((module) => module.icon === "bible")}
        canViewGiving={modules.some((module) => module.icon === "giving")}
      >
        {children}
      </MobileAppShell>
    </AppDialogProvider>
  );
}
