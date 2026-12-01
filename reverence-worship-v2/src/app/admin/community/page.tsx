import { prisma } from "@/lib/prisma";
import { communityAttachmentCutoff } from "@/lib/community-attachment-retention";
import { communityPath, communityPinKey, requireCommunityUser } from "./access";
import { ChatPolicy } from "./settings/chat-policy";
import { CommunityMembers } from "./settings/members";
import { SettingsDialog } from "./settings/settings-dialog";
import { ChatRoom, type ChatMessage } from "./chat-room";

const pageSize = 40;
const author = { select: { name: true } } as const;

async function getPinnedMessage(attachmentCutoff: Date) {
  const setting = await prisma.systemSetting.findUnique({ where: { key: communityPinKey }, select: { value: true } });
  if (typeof setting?.value !== "number" || !Number.isInteger(setting.value) || setting.value < 1 || setting.value > 2147483647) return null;
  const post = await prisma.communityPost.findFirst({
    where: { id: setting.value, deletedAt: null },
    select: { id: true, body: true, createdAt: true, author, attachment: { select: { name: true } } },
  });
  return post && {
    id: post.id,
    name: post.author?.name ?? "Former member",
    body: post.body || (post.createdAt <= attachmentCutoff ? "Attachment expired" : post.attachment?.name ?? ""),
  };
}

export default async function CommunityPage({ searchParams }: {
  searchParams: Promise<{ before?: string; q?: string; settings?: string; member?: string; memberAfter?: string }>;
}) {
  const user = await requireCommunityUser();
  const params = await searchParams;
  const before = Number(params.before);
  const hasCursor = Number.isInteger(before) && before > 0 && before <= 2147483648;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const archive = hasCursor || Boolean(query);
  const closeParams = new URLSearchParams();
  if (hasCursor) closeParams.set("before", String(before));
  if (query) closeParams.set("q", query);
  const closeHref = closeParams.size ? `${communityPath}?${closeParams}` : communityPath;
  const settingsParams = new URLSearchParams(closeParams);
  settingsParams.set("settings", "1");
  const attachmentCutoff = communityAttachmentCutoff();
  const [pinned, posts] = await Promise.all([getPinnedMessage(attachmentCutoff), prisma.communityPost.findMany({
    where: {
      id: hasCursor && before < 2147483648 ? { lt: before } : undefined,
      body: query ? { contains: query, mode: "insensitive" } : undefined,
      deletedAt: query ? null : undefined,
    },
    orderBy: { id: "desc" },
    take: pageSize + 1,
    include: {
      author,
      replyTo: { select: { id: true, body: true, createdAt: true, deletedAt: true, author, attachment: { select: { name: true } } } },
      attachment: { select: { name: true, imageType: true } },
      comments: { include: { author }, orderBy: { id: "asc" } },
      reactions: { select: { kind: true, userId: true } },
    },
  })]);
  const messages: ChatMessage[] = posts.slice(0, pageSize).reverse().map((post) => {
    const counts: Partial<Record<string, number>> = {};
    for (const { kind } of post.reactions) counts[kind] = (counts[kind] ?? 0) + 1;
    return {
      id: post.id,
      name: post.author?.name ?? "Former member",
      body: post.body,
      own: post.authorId === user.id,
      createdAt: post.createdAt.toISOString(),
      edited: Boolean(post.editedAt),
      deleted: Boolean(post.deletedAt),
      attachment: post.deletedAt || post.createdAt <= attachmentCutoff ? null : post.attachment,
      attachmentExpired: !post.deletedAt && !post.body && post.createdAt <= attachmentCutoff,
      quote: post.replyTo && {
        id: post.replyTo.id,
        name: post.replyTo.author?.name ?? "Former member",
        body: post.replyTo.deletedAt ? "Message deleted" : post.replyTo.body ||
          (post.replyTo.createdAt <= attachmentCutoff ? "Attachment expired" : post.replyTo.attachment?.name ?? ""),
      },
      comments: post.deletedAt ? [] : post.comments.map((comment) => ({
        id: comment.id,
        name: comment.author?.name ?? "Former member",
        body: comment.body,
        createdAt: comment.createdAt.toISOString(),
      })),
      counts: post.deletedAt ? {} : counts,
      selected: post.deletedAt ? undefined : post.reactions.find((reaction) => reaction.userId === user.id)?.kind,
    };
  });

  return (
    <>
      <ChatRoom
        key={`${hasCursor ? before : "latest"}:${query}`}
        messages={messages}
        archive={archive}
        query={query}
        pinned={pinned}
        settingsHref={user.canManageMembers ? `${communityPath}?${settingsParams}` : undefined}
        canWrite={user.canWrite}
        canReact={user.canReact}
        olderBefore={posts.length > pageSize ? messages[0]?.id : undefined}
      />
      {user.canManageMembers && params.settings === "1" && (
        <SettingsDialog closeHref={closeHref}>
          <ChatPolicy {...user.policy} />
          <CommunityMembers member={params.member} memberAfter={params.memberAfter} chatParams={closeParams} />
        </SettingsDialog>
      )}
    </>
  );
}
