import { prisma } from "@/lib/prisma";
import { communityAttachmentCutoff } from "@/lib/community-attachment-retention";
import { requireCommunityUser } from "../../access";

export async function GET(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  await requireCommunityUser();
  const postId = Number((await params).postId);
  if (!Number.isInteger(postId) || postId < 1 || postId > 2147483647) return new Response(null, { status: 404 });

  const file = await prisma.communityAttachment.findFirst({
    where: { postId, post: { deletedAt: null, createdAt: { gt: communityAttachmentCutoff() } } },
    select: { name: true, imageType: true, content: true },
  });
  if (!file) return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });

  const preview = new URL(request.url).searchParams.has("preview") && file.imageType;
  const name = encodeURIComponent(file.name).replace(/['()*]/g, (char) => "%" + char.charCodeAt(0).toString(16));
  return new Response(new Uint8Array(file.content), {
    headers: {
      "Content-Type": preview || "application/octet-stream",
      "Content-Disposition": `${preview ? "inline" : "attachment"}; filename*=UTF-8''${name}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
