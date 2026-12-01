import { prisma } from "@/lib/prisma";
import { communityAttachmentCutoff } from "@/lib/community-attachment-retention";
import { requireCommunityAdmin } from "../access";

export async function GET() {
  await requireCommunityAdmin();
  const attachmentCutoff = communityAttachmentCutoff();
  const author = { select: { name: true } } as const;
  const messages = await prisma.communityPost.findMany({
    orderBy: { id: "asc" },
    select: {
      id: true, body: true, createdAt: true, editedAt: true, deletedAt: true, replyToId: true, author,
      attachment: { select: { name: true, imageType: true } },
      comments: { orderBy: { id: "asc" }, select: { body: true, createdAt: true, author } },
      reactions: { select: { kind: true, user: author } },
    },
  });
  return Response.json({
    exportedAt: new Date().toISOString(),
    messages: messages.map((message) => message.deletedAt
      ? { ...message, body: "", attachment: null, comments: [], reactions: [] }
      : message.createdAt <= attachmentCutoff ? { ...message, attachment: null } : message),
  }, {
    headers: {
      "Content-Disposition": 'attachment; filename="community-chat.json"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
