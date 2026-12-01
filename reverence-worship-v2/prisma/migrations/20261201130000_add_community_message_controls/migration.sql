ALTER TABLE "community_posts"
ADD COLUMN "edited_at" TIMESTAMP(3),
ADD COLUMN "deleted_at" TIMESTAMP(3),
ADD COLUMN "reply_to_id" INTEGER;

CREATE INDEX "community_posts_reply_to_id_idx" ON "community_posts"("reply_to_id");

ALTER TABLE "community_posts" ADD CONSTRAINT "community_posts_reply_to_id_fkey"
FOREIGN KEY ("reply_to_id") REFERENCES "community_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
