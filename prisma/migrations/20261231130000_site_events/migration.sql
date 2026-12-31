-- Événements du site gérés dans l'admin : décoration, bandeau, badge à gagner.
CREATE TABLE "site_events" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "decor" TEXT NOT NULL DEFAULT 'none',
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "earn_until" TIMESTAMP(3),
    "banner_text" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "reward_key" TEXT,
    "reward_badge_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "site_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "site_events_starts_at_ends_at_idx" ON "site_events"("starts_at", "ends_at");

ALTER TABLE "site_events" ADD CONSTRAINT "site_events_reward_badge_id_fkey"
    FOREIGN KEY ("reward_badge_id") REFERENCES "custom_badges"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Noël 2026, jusqu'ici écrit dans le code (lib/seasons.ts) : mêmes dates, heure de Bruxelles.
INSERT INTO "site_events" ("id", "name", "decor", "starts_at", "ends_at", "earn_until", "banner_text", "reward_key", "updated_at")
VALUES (
    'noel-2026',
    'Noël 2026',
    'noel',
    TIMESTAMP '2026-11-30 23:00:00',
    TIMESTAMP '2027-01-06 23:00:00',
    TIMESTAMP '2026-12-31 23:00:00',
    'C''est Noël sur le wiki : une contribution validée avant le 31 décembre fait gagner le badge et le cadre Noël 2026.',
    'noel-2026',
    CURRENT_TIMESTAMP
);
