"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { communityPath, communityPinKey, requireCommunityUser } from "./access";
import { attachmentImageType, attachmentLimit } from "./attachment";

const message = z.string().trim().max(4000);
const postIdSchema = z.number().int().min(1).max(2147483647);
const reactionSchema = z.string().max(64).regex(new RegExp("^\\p{RGI_Emoji}$", "v"));

type ActionResult = { error: string } | null;

export async function setPinnedMessage(postId: number, pin: boolean): Promise<ActionResult> {
  const user = await requireCommunityUser();
  if (!user.canWrite) return { error: "Your Community Chat access is read-only." };
  if (!postIdSchema.safeParse(postId).success) return { error: "This message is unavailable." };
  if (pin) {
    const post = await prisma.communityPost.findFirst({ where: { id: postId, deletedAt: null }, select: { id: true } });
    if (!post) return { error: "This message is unavailable." };
    await prisma.systemSetting.upsert({
      where: { key: communityPinKey },
      update: { value: post.id },
      create: { key: communityPinKey, value: post.id, group: "community" },
    });
  } else {
    await prisma.systemSetting.deleteMany({ where: { key: communityPinKey, value: { equals: postId } } });
  }
  revalidatePath(communityPath);
  return null;
}

export async function publishPost(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireCommunityUser();
  if (!user.canWrite) return { error: "Your Community Chat access is read-only." };
  const body = message.safeParse(formData.get("body"));
  const upload = formData.get("attachment");
  const file = upload instanceof File ? upload : null;
  if (file && (!file.size || file.size > attachmentLimit)) return { error: "Choose a file between 1 byte and 4 MB." };
  if (!body.success) return { error: "Messages can be up to 4,000 characters." };
  if (!body.data && !file) return { error: "Enter a message or add an attachment." };
  const quoted = formData.get("replyTo");
  const replyToId = quoted === null ? undefined : Number(quoted);
  if (replyToId !== undefined) {
    if (!postIdSchema.safeParse(replyToId).success ||
      !await prisma.communityPost.findFirst({ where: { id: replyToId, deletedAt: null }, select: { id: true } })) {
      return { error: "The message you’re replying to is unavailable." };
    }
  }

  const content = file ? new Uint8Array(await file.arrayBuffer()) : null;
  await prisma.communityPost.create({
    data: {
      authorId: user.id,
      body: body.data,
      replyToId,
      attachment: file && content ? {
        create: { name: file.name.slice(0, 180).toWellFormed().replaceAll("\0", "") || "Attachment", imageType: attachmentImageType(content), content },
      } : undefined,
    },
  });
  revalidatePath(communityPath);
  return null;
}

export async function editPost(postId: number, _previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireCommunityUser();
  if (!user.canWrite) return { error: "Your Community Chat access is read-only." };
  const body = message.safeParse(formData.get("body"));
  if (!body.success) return { error: "Messages can be up to 4,000 characters." };
  if (!postIdSchema.safeParse(postId).success) return { error: "This message is unavailable." };
  const result = await prisma.communityPost.updateMany({
    where: { id: postId, authorId: user.id, deletedAt: null, attachment: body.data ? undefined : { isNot: null } },
    data: { body: body.data, editedAt: new Date() },
  });
  if (!result.count) return { error: body.data ? "This message can no longer be edited." : "Enter a message before saving." };
  revalidatePath(communityPath);
  return null;
}

export async function deletePost(postId: number): Promise<ActionResult> {
  const user = await requireCommunityUser();
  if (!user.canWrite) return { error: "Your Community Chat access is read-only." };
  if (!postIdSchema.safeParse(postId).success) return { error: "This message is unavailable." };
  await prisma.$transaction(async (tx) => {
    const deleted = await tx.communityPost.updateMany({
      where: { id: postId, authorId: user.id, deletedAt: null },
      data: { body: "", deletedAt: new Date() },
    });
    if (deleted.count) await tx.communityAttachment.deleteMany({ where: { postId } });
  });
  revalidatePath(communityPath);
  return null;
}

export async function publishComment(postId: number, _previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireCommunityUser();
  if (!user.canWrite) return { error: "Your Community Chat access is read-only." };
  const body = message.safeParse(formData.get("body"));
  if (!body.success || !body.data) return { error: "Enter a reply between 1 and 4,000 characters." };
  if (!postIdSchema.safeParse(postId).success) return { error: "This post is unavailable." };

  const post = await prisma.communityPost.findFirst({ where: { id: postId, deletedAt: null }, select: { id: true } });
  if (!post) return { error: "This message is unavailable." };
  await prisma.communityComment.create({ data: { postId, authorId: user.id, body: body.data } });
  revalidatePath(communityPath);
  return null;
}

export async function changeReaction(postId: number, _previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireCommunityUser();
  if (!user.canReact) return { error: "Reactions are unavailable for your Community Chat access." };
  if (!postIdSchema.safeParse(postId).success) return { error: "This post is unavailable." };
  const kind = reactionSchema.safeParse(formData.get("add") ?? formData.get("remove"));
  if (!kind.success) return { error: "Choose a reaction." };
  const post = await prisma.communityPost.findFirst({ where: { id: postId, deletedAt: null }, select: { id: true } });
  if (!post) return { error: "This message is unavailable." };

  if (formData.has("remove")) {
    await prisma.communityReaction.deleteMany({ where: { postId, userId: user.id, kind: kind.data } });
  } else {
    await prisma.communityReaction.upsert({
      where: { postId_userId: { postId, userId: user.id } },
      create: { postId, userId: user.id, kind: kind.data },
      update: { kind: kind.data },
    });
  }
  revalidatePath(communityPath);
  return null;
}
