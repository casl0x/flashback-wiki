-- Propositions : grade et section(s) proposés pour le groupe.
ALTER TABLE "Suggestion" ADD COLUMN IF NOT EXISTS "grade" TEXT;
ALTER TABLE "Suggestion" ADD COLUMN IF NOT EXISTS "section" TEXT;
