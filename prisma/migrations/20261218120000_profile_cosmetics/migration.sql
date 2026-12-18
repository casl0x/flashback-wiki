-- Cosmétiques de profil : cadre photo, titre et badges en vitrine.
ALTER TABLE "UserProfile" ADD COLUMN "avatarFrame" TEXT;
ALTER TABLE "UserProfile" ADD COLUMN "profileTitle" TEXT;
ALTER TABLE "UserProfile" ADD COLUMN "featuredBadges" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Badge de saison « Noël 2026 » (lib/seasons.ts) : rattrapage pour les contributions
-- validées depuis le 1er décembre 2026 (heure de Bruxelles), avant la mise en ligne.
UPDATE "UserProfile"
SET "badges" = array_append(COALESCE("badges", ARRAY[]::TEXT[]), 'noel-2026')
WHERE NOT ('noel-2026' = ANY(COALESCE("badges", ARRAY[]::TEXT[])))
  AND (
    "id" IN (
      SELECT "userProfileId" FROM "PointEntry"
      WHERE "createdAt" >= TIMESTAMP '2026-11-30 23:00:00'
        AND "createdAt" < TIMESTAMP '2026-12-31 23:00:00'
    )
    OR "clerkUserId" IN (
      SELECT "clerkUserId" FROM "Suggestion"
      WHERE "status" = 'accepted'
        AND "clerkUserId" IS NOT NULL
        AND "reviewed_at" >= TIMESTAMP '2026-11-30 23:00:00'
        AND "reviewed_at" < TIMESTAMP '2026-12-31 23:00:00'
    )
  );
