-- Sections des services publics (DOA, Crime, PA, K-9…), multi-sections par membre, + modèles.
CREATE TABLE IF NOT EXISTS "groupe_sections" (
  "id" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "ordre" INTEGER NOT NULL DEFAULT 0,
  "color" TEXT,
  "groupe_id" TEXT NOT NULL,
  CONSTRAINT "groupe_sections_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "groupe_sections_groupe_id_nom_key" ON "groupe_sections"("groupe_id", "nom");

CREATE TABLE IF NOT EXISTS "character_groupe_sections" (
  "character_groupe_id" TEXT NOT NULL,
  "section_id" TEXT NOT NULL,
  CONSTRAINT "character_groupe_sections_pkey" PRIMARY KEY ("character_groupe_id", "section_id")
);
CREATE INDEX IF NOT EXISTS "character_groupe_sections_section_id_idx" ON "character_groupe_sections"("section_id");

CREATE TABLE IF NOT EXISTS "section_modeles" (
  "id" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "ordre" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "section_modeles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "section_modeles_nom_key" ON "section_modeles"("nom");

CREATE TABLE IF NOT EXISTS "section_modele_items" (
  "id" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "color" TEXT,
  "ordre" INTEGER NOT NULL DEFAULT 0,
  "modele_id" TEXT NOT NULL,
  CONSTRAINT "section_modele_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "section_modele_items_modele_id_idx" ON "section_modele_items"("modele_id");

DO $$ BEGIN
  ALTER TABLE "groupe_sections" ADD CONSTRAINT "groupe_sections_groupe_id_fkey" FOREIGN KEY ("groupe_id") REFERENCES "groupes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "character_groupe_sections" ADD CONSTRAINT "character_groupe_sections_character_groupe_id_fkey" FOREIGN KEY ("character_groupe_id") REFERENCES "character_groupes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "character_groupe_sections" ADD CONSTRAINT "character_groupe_sections_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "groupe_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "section_modele_items" ADD CONSTRAINT "section_modele_items_modele_id_fkey" FOREIGN KEY ("modele_id") REFERENCES "section_modeles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

INSERT INTO "section_modeles" ("id", "nom", "ordre") VALUES ('sm_police', 'Police', 0) ON CONFLICT DO NOTHING;
INSERT INTO "section_modele_items" ("id", "nom", "ordre", "modele_id")
SELECT v.id, v.nom, v.ordre, 'sm_police' FROM (VALUES
  ('smi_police_doa','DOA',0),('smi_police_crime','Crime',1),('smi_police_pa','PA',2),('smi_police_k9','K-9',3),('smi_police_hp','HP',4)
) AS v(id,nom,ordre)
WHERE EXISTS (SELECT 1 FROM "section_modeles" WHERE "id"='sm_police')
ON CONFLICT DO NOTHING;
