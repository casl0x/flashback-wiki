-- Persos en feat sur un son : le son garde une seule ligne, sur la fiche du perso principal.
-- Table à part : le site continue de fonctionner tant que la migration n'est pas appliquée.
CREATE TABLE IF NOT EXISTS "sound_feats" (
  "sound_id" TEXT NOT NULL,
  "character_id" TEXT NOT NULL,
  CONSTRAINT "sound_feats_pkey" PRIMARY KEY ("sound_id", "character_id")
);
CREATE INDEX IF NOT EXISTS "sound_feats_character_id_idx" ON "sound_feats"("character_id");
DO $$ BEGIN
  ALTER TABLE "sound_feats" ADD CONSTRAINT "sound_feats_sound_id_fkey"
    FOREIGN KEY ("sound_id") REFERENCES "sounds"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "sound_feats" ADD CONSTRAINT "sound_feats_character_id_fkey"
    FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
