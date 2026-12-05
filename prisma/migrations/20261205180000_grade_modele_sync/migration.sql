-- Lien entre un groupe et son modèle de grades, et entre chaque grade et le grade du modèle d'où il vient :
-- les modifications d'un modèle se répercutent sur les groupes liés. Tolérant : rejouable sans erreur.
ALTER TABLE "groupes" ADD COLUMN IF NOT EXISTS "grade_modele_id" TEXT;
ALTER TABLE "groupe_grades" ADD COLUMN IF NOT EXISTS "modele_item_id" TEXT;
CREATE INDEX IF NOT EXISTS "groupe_grades_modele_item_id_idx" ON "groupe_grades"("modele_item_id");

DO $$ BEGIN
  ALTER TABLE "groupes" ADD CONSTRAINT "groupes_grade_modele_id_fkey"
    FOREIGN KEY ("grade_modele_id") REFERENCES "grade_modeles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "groupe_grades" ADD CONSTRAINT "groupe_grades_modele_item_id_fkey"
    FOREIGN KEY ("modele_item_id") REFERENCES "grade_modele_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
