CREATE TYPE "CommunityAccess" AS ENUM ('muted', 'removed');

CREATE TABLE "community_memberships" (
    "user_id" INTEGER NOT NULL,
    "access" "CommunityAccess" NOT NULL,
    CONSTRAINT "community_memberships_pkey" PRIMARY KEY ("user_id"),
    CONSTRAINT "community_memberships_user_id_fkey"
      FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
