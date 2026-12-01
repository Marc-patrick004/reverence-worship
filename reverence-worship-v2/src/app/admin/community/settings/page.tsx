import { redirect } from "next/navigation";
import { communityPath, requireCommunityAdmin } from "../access";

export default async function CommunitySettingsPage() {
  await requireCommunityAdmin();
  redirect(`${communityPath}?settings=1`);
}
