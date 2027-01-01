// Lisibilité des textes posés sur les couleurs choisies dans l'admin (versions, groupes, grades).

const channels = (hex: string | null | undefined): number[] | null => {
  const m = hex?.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  return m ? m.slice(1).map((x) => parseInt(x, 16) / 255) : null;
};

const luminance = (hex: string | null | undefined): number | null => {
  const c = channels(hex);
  if (!c) return null;
  const [r, g, b] = c.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Encre sur les couleurs claires, blanc sur les foncées : la plus contrastée des deux. */
export function textOn(hex: string | null | undefined): string {
  const l = luminance(hex);
  return l !== null && l > 0.19 ? "#130D1A" : "#FFFFFF";
}

/** Couleur utilisable en texte sur le fond sombre : éclaircie si elle est trop foncée. */
export function readable(hex: string): string {
  const l = luminance(hex);
  if (l === null || l >= 0.26) return hex;
  return `color-mix(in srgb, ${hex} ${Math.round(45 + l * 160)}%, white)`;
}
