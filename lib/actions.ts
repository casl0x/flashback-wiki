"use server";
import { revalidateTag } from "next/cache";

export async function invalidateWikiCache() {
  revalidateTag("wiki-data", "wiki");
}

export async function invalidateProfilesCache() {
  revalidateTag("profiles", "wiki");
}

/** Invalidation immédiate (sans servir l'ancienne version le temps de la régénération). */
export async function invalidateWikiCacheNow() {
  revalidateTag("wiki-data", { expire: 0 });
}
