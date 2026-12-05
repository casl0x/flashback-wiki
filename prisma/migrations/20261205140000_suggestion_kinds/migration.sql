-- Propositions : relation, musique d'un perso, entreprise ou groupe (en plus des fiches perso).
ALTER TABLE "Suggestion" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'character';
ALTER TABLE "Suggestion" ADD COLUMN IF NOT EXISTS "payload" JSONB;
