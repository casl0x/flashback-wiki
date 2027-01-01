-- Liens entre groupes, par version (pages des groupes et organigramme de l'Univers).
CREATE TABLE "groupe_liens" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "groupe_a_id" TEXT NOT NULL,
    "groupe_b_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    CONSTRAINT "groupe_liens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "groupe_liens_groupe_a_id_groupe_b_id_version_id_key" ON "groupe_liens"("groupe_a_id", "groupe_b_id", "version_id");
CREATE INDEX "groupe_liens_groupe_b_id_idx" ON "groupe_liens"("groupe_b_id");
CREATE INDEX "groupe_liens_version_id_idx" ON "groupe_liens"("version_id");

ALTER TABLE "groupe_liens" ADD CONSTRAINT "groupe_liens_groupe_a_id_fkey"
    FOREIGN KEY ("groupe_a_id") REFERENCES "groupes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "groupe_liens" ADD CONSTRAINT "groupe_liens_groupe_b_id_fkey"
    FOREIGN KEY ("groupe_b_id") REFERENCES "groupes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "groupe_liens" ADD CONSTRAINT "groupe_liens_version_id_fkey"
    FOREIGN KEY ("version_id") REFERENCES "versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Journal de l'admin : qui a changé quoi (page Modifications).
CREATE TABLE "admin_changes" (
    "id" TEXT NOT NULL,
    "admin_user_id" TEXT NOT NULL,
    "admin_name" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "href" TEXT,
    "details" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "admin_changes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "admin_changes_created_at_idx" ON "admin_changes"("created_at");
CREATE INDEX "admin_changes_section_created_at_idx" ON "admin_changes"("section", "created_at");
CREATE INDEX "admin_changes_admin_user_id_created_at_idx" ON "admin_changes"("admin_user_id", "created_at");
