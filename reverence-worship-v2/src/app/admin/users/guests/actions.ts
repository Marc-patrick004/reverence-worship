"use server";

import { revalidatePath } from "next/cache";
import type { CommunityGuestStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { requireGuestManager } from "./access";

export async function manageGuestRequest(
  id: number,
  expectedStatus: CommunityGuestStatus,
  form: FormData,
): Promise<string | null> {
  const admin = await requireGuestManager();
  const action = form.get("action");
  if (!Number.isInteger(id) || id < 1 || id > 2147483647 ||
    !["pending", "approved", "rejected"].includes(expectedStatus) ||
    (action !== "approved" && action !== "rejected" && action !== "delete")) return "Choose a valid request action.";

  try {
    const where = { id, status: expectedStatus };
    const result = action === "delete"
      ? await prisma.communityGuestRequest.deleteMany({ where })
      : await prisma.communityGuestRequest.updateMany({
        where,
        data: { status: action, reviewedAt: new Date(), reviewedById: admin.id },
      });
    revalidatePath("/admin/users/guests");
    return result.count ? null : "This request changed. Review its current status and try again.";
  } catch (error) {
    console.error("Guest request review failed.", error);
    return "Unable to update this request. Try again.";
  }
}
