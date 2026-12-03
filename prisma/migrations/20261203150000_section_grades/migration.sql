-- Grades propres à chaque section (et à celles des modèles). Suppose la migration groupe_sections appliquée.
CREATE TABLE IF NOT EXISTS "groupe_section_grades" (
  "id" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "ordre" INTEGER NOT NULL DEFAULT 0,
  "color" TEXT,
  "section_id" TEXT NOT NULL,
  CONSTRAINT "groupe_section_grades_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "groupe_section_grades_section_id_nom_key" ON "groupe_section_grades"("section_id", "nom");

CREATE TABLE IF NOT EXISTS "section_modele_grades" (
  "id" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "color" TEXT,
  "ordre" INTEGER NOT NULL DEFAULT 0,
  "item_id" TEXT NOT NULL,
  CONSTRAINT "section_modele_grades_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "section_modele_grades_item_id_idx" ON "section_modele_grades"("item_id");

ALTER TABLE "character_groupe_sections" ADD COLUMN IF NOT EXISTS "grade_id" TEXT;

DO $$ BEGIN
  ALTER TABLE "groupe_section_grades" ADD CONSTRAINT "groupe_section_grades_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "groupe_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "section_modele_grades" ADD CONSTRAINT "section_modele_grades_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "section_modele_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "character_groupe_sections" ADD CONSTRAINT "character_groupe_sections_grade_id_fkey" FOREIGN KEY ("grade_id") REFERENCES "groupe_section_grades"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
