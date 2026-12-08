-- Lien entre un service public et son modèle de sections, entre chaque section et la section du modèle d'où elle vient,
-- et entre chaque grade de section et le grade du modèle : les modifications d'un modèle se répercutent sur les services liés.
-- Tolérant : rejouable sans erreur.
ALTER TABLE "groupes" ADD COLUMN IF NOT EXISTS "section_modele_id" TEXT;
ALTER TABLE "groupe_sections" ADD COLUMN IF NOT EXISTS "modele_item_id" TEXT;
ALTER TABLE "groupe_section_grades" ADD COLUMN IF NOT EXISTS "modele_grade_id" TEXT;
CREATE INDEX IF NOT EXISTS "groupe_sections_modele_item_id_idx" ON "groupe_sections"("modele_item_id");
CREATE INDEX IF NOT EXISTS "groupe_section_grades_modele_grade_id_idx" ON "groupe_section_grades"("modele_grade_id");

DO $$ BEGIN
  ALTER TABLE "groupes" ADD CONSTRAINT "groupes_section_modele_id_fkey"
    FOREIGN KEY ("section_modele_id") REFERENCES "section_modeles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "groupe_sections" ADD CONSTRAINT "groupe_sections_modele_item_id_fkey"
    FOREIGN KEY ("modele_item_id") REFERENCES "section_modele_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "groupe_section_grades" ADD CONSTRAINT "groupe_section_grades_modele_grade_id_fkey"
    FOREIGN KEY ("modele_grade_id") REFERENCES "section_modele_grades"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
