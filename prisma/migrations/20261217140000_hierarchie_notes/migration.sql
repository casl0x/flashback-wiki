-- Hiérarchies : précision libre par membre et courte explication par grade.
ALTER TABLE "character_groupes" ADD COLUMN IF NOT EXISTS "note" TEXT;
ALTER TABLE "groupe_grades" ADD COLUMN IF NOT EXISTS "note" TEXT;
