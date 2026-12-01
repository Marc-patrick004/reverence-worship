CREATE TYPE "CommunityGuestStatus" AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE "community_guest_requests" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "status" "CommunityGuestStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(3),
    "reviewed_by_id" INTEGER,
    CONSTRAINT "community_guest_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "community_guest_requests_reviewed_by_id_fkey"
      FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "community_guest_requests_email_key" ON "community_guest_requests"("email");
CREATE INDEX "community_guest_requests_status_id_idx" ON "community_guest_requests"("status", "id");
