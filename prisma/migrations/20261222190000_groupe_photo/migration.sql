-- Photo d'équipe d'un groupe, affichée en couverture de sa page.
-- Table à part : le site continue de fonctionner tant que la migration n'est pas appliquée.
CREATE TABLE IF NOT EXISTS "groupe_photos" (
  "groupe_id" TEXT NOT NULL,
  "image_url" TEXT NOT NULL,
  CONSTRAINT "groupe_photos_pkey" PRIMARY KEY ("groupe_id")
);
DO $$ BEGIN
  ALTER TABLE "groupe_photos" ADD CONSTRAINT "groupe_photos_groupe_id_fkey"
    FOREIGN KEY ("groupe_id") REFERENCES "groupes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
