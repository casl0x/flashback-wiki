-- Fiche par version d'un groupe : description, état dissous et raison de la dissolution.
-- Tolérant (IF NOT EXISTS / ON CONFLICT) : rejouable sans erreur.
CREATE TABLE IF NOT EXISTS "groupe_versions" (
  "id" TEXT NOT NULL,
  "description" TEXT,
  "dissous" BOOLEAN NOT NULL DEFAULT false,
  "raison_dissolution" TEXT,
  "groupe_id" TEXT NOT NULL,
  "version_id" TEXT NOT NULL,
  CONSTRAINT "groupe_versions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "groupe_versions_groupe_id_version_id_key" ON "groupe_versions"("groupe_id", "version_id");
DO $$ BEGIN
  ALTER TABLE "groupe_versions" ADD CONSTRAINT "groupe_versions_groupe_id_fkey"
    FOREIGN KEY ("groupe_id") REFERENCES "groupes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "groupe_versions" ADD CONSTRAINT "groupe_versions_version_id_fkey"
    FOREIGN KEY ("version_id") REFERENCES "versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Reprise des groupes déjà dissous : leur état et leur raison (bloc [dissolution] de la description)
-- passent sur la dernière version du groupe (la plus récente où il a des membres).
INSERT INTO "groupe_versions" ("id", "groupe_id", "version_id", "dissous", "raison_dissolution")
SELECT 'gv_' || g."id", g."id", last."version_id", true,
       NULLIF(btrim(substring(g."description" from '\[dissolution\]([\s\S]*?)\[/dissolution\]')), '')
FROM "groupes" g
JOIN LATERAL (
  SELECT cg."version_id" FROM "character_groupes" cg
  WHERE cg."groupe_id" = g."id" AND cg."version_id" IS NOT NULL
  ORDER BY COALESCE(NULLIF(regexp_replace(cg."version_id", '\D', '', 'g'), '')::int, 999) DESC, cg."version_id" DESC
  LIMIT 1
) last ON true
WHERE g."dissous" = true
ON CONFLICT DO NOTHING;

-- Groupes dissous sans aucun membre daté : la version la plus récente du site.
INSERT INTO "groupe_versions" ("id", "groupe_id", "version_id", "dissous", "raison_dissolution")
SELECT 'gv_' || g."id", g."id",
       (SELECT v."id" FROM "versions" v
        ORDER BY COALESCE(NULLIF(regexp_replace(v."id", '\D', '', 'g'), '')::int, 999) DESC, v."id" DESC LIMIT 1),
       true,
       NULLIF(btrim(substring(g."description" from '\[dissolution\]([\s\S]*?)\[/dissolution\]')), '')
FROM "groupes" g
WHERE g."dissous" = true
  AND NOT EXISTS (SELECT 1 FROM "groupe_versions" gv WHERE gv."groupe_id" = g."id")
  AND EXISTS (SELECT 1 FROM "versions")
ON CONFLICT DO NOTHING;

-- La raison vit désormais dans la fiche : on retire le bloc caché de la description (seulement si repris).
UPDATE "groupes" g
SET "description" = NULLIF(regexp_replace(g."description", '\s*\[dissolution\][\s\S]*?\[/dissolution\]\s*$', ''), '')
WHERE g."description" LIKE '%[dissolution]%'
  AND EXISTS (SELECT 1 FROM "groupe_versions" gv WHERE gv."groupe_id" = g."id");
