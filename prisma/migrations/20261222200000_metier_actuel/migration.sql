-- Second métier « actuel » d'un perso : passages marqués actuels en plus du dernier.
-- Table à part : le site continue de fonctionner tant que la migration n'est pas appliquée.
CREATE TABLE IF NOT EXISTS "character_groupe_actuels" (
  "character_groupe_id" TEXT NOT NULL,
  CONSTRAINT "character_groupe_actuels_pkey" PRIMARY KEY ("character_groupe_id")
);
DO $$ BEGIN
  ALTER TABLE "character_groupe_actuels" ADD CONSTRAINT "character_groupe_actuels_character_groupe_id_fkey"
    FOREIGN KEY ("character_groupe_id") REFERENCES "character_groupes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
