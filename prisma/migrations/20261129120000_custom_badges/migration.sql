-- Badges personnalisés créés dans l'admin et attribués à la main.
CREATE TABLE "custom_badges" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "icon" TEXT NOT NULL DEFAULT '🏅',
    "color" TEXT NOT NULL DEFAULT '#8AB4FF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "custom_badges_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "custom_badge_assignments" (
    "badgeId" TEXT NOT NULL,
    "userProfileId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "custom_badge_assignments_pkey" PRIMARY KEY ("badgeId", "userProfileId")
);

CREATE INDEX "custom_badge_assignments_userProfileId_idx" ON "custom_badge_assignments"("userProfileId");

ALTER TABLE "custom_badge_assignments" ADD CONSTRAINT "custom_badge_assignments_badgeId_fkey" FOREIGN KEY ("badgeId") REFERENCES "custom_badges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "custom_badge_assignments" ADD CONSTRAINT "custom_badge_assignments_userProfileId_fkey" FOREIGN KEY ("userProfileId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
