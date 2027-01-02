// Images Cloudinary (utilisable côté client comme côté serveur).

/** Dossier Cloudinary dans lequel sont rangées toutes les images uploadées. */
export const CLOUDINARY_FOLDER = "flashback-wiki";

/**
 * Compte Cloudinary des images. Nom public (présent dans chaque adresse d'image) : la valeur de repli
 * garde les portraits visibles en local quand la variable n'est pas définie.
 */
export const CLOUDINARY_CLOUD = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "dehdo9kmp";

/**
 * Photo d'un perso : `c_limit` avec `object-contain`, pour la montrer entière dans un cadre horizontal.
 * La plupart sont des captures horizontales où un recadrage vertical coupe le perso.
 *
 * Petites vignettes carrées (avatars) : `c_fill,g_auto`. Les visages passent en priorité, et sans visage reconnu
 * le cadre suit le sujet de l'image. `g_face` prenait alors le milieu, à côté du perso sur une capture horizontale.
 */
export function cloudinaryUrl(imageUrl: string, transform: string): string {
  if (/^https?:\/\//.test(imageUrl)) return imageUrl;
  return `https://res.cloudinary.com/${CLOUDINARY_CLOUD}/image/upload/${transform}/${imageUrl}`;
}

export function initials(nom: string): string {
  const words = nom.replace(/[«»"“”]/g, " ").split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "?";
  const last = words.length > 1 ? words.at(-1)![0] : "";
  return (first + last).toUpperCase();
}
