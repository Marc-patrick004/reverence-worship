CREATE TABLE "community_attachments" (
    "post_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "image_type" TEXT,
    "content" BYTEA NOT NULL,
    CONSTRAINT "community_attachments_pkey" PRIMARY KEY ("post_id"),
    CONSTRAINT "community_attachments_post_id_fkey"
      FOREIGN KEY ("post_id") REFERENCES "community_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
