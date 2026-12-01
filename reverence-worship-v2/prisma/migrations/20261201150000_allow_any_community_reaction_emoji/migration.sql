BEGIN;

ALTER TABLE "community_reactions" ALTER COLUMN "kind" TYPE TEXT USING (
    CASE "kind"::TEXT
        WHEN 'like' THEN '👍'
        WHEN 'love' THEN '❤️'
        WHEN 'pray' THEN '🙏'
        WHEN 'celebrate' THEN '🎉'
    END
);

DROP TYPE "CommunityReactionKind";

COMMIT;
