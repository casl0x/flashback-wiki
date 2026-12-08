-- Prise en charge des éléments de modération (« ticket » : qui s'en occupe).
CREATE TABLE "moderation_claims" (
    "id" TEXT NOT NULL,
    "tab" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "admin_user_id" TEXT NOT NULL,
    "admin_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "moderation_claims_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "moderation_claims_tab_item_id_key" ON "moderation_claims"("tab", "item_id");
