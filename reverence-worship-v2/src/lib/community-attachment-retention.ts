export const communityAttachmentRetentionDays = 90;

export function communityAttachmentCutoff(now = new Date()) {
  return new Date(now.getTime() - communityAttachmentRetentionDays * 86_400_000);
}
