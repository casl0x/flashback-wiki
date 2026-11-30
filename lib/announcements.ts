// Annonces structurées : un type, un titre, un message d'intro et des étapes.
// Stockées en JSON dans `Announcement.message` (pas de migration). Les annonces
// plus anciennes, en texte simple, sont lues comme une annonce sans étape.
// Fichier sans dépendance serveur : utilisé par la modale, l'aperçu admin et la validation.

export type AnnouncementKind = "news" | "info" | "event" | "maintenance" | "important";

export const ANNOUNCEMENT_KINDS: Record<
  AnnouncementKind,
  { label: string; icon: string; color: string }
> = {
  news: { label: "Nouveauté", icon: "⚡", color: "#8AB4FF" },
  info: { label: "Information", icon: "💬", color: "#7FD4F0" },
  event: { label: "Événement", icon: "🎉", color: "#C9A8FF" },
  maintenance: { label: "Maintenance", icon: "🔧", color: "#F6B26B" },
  important: { label: "Important", icon: "❗", color: "#FF8A8E" },
};

export type AnnouncementStep = { icon: string; title: string; text: string };

export type AnnouncementData = {
  title: string;
  kind: AnnouncementKind;
  /** Texte de la première page, sous le titre. */
  intro: string;
  steps: AnnouncementStep[];
};

export const ANNOUNCEMENT_LIMITS = {
  title: 80,
  intro: 1500,
  steps: 8,
  stepTitle: 60,
  stepText: 1500,
  icon: 8,
} as const;

export function emptyAnnouncement(): AnnouncementData {
  return { title: "", kind: "news", intro: "", steps: [] };
}

const isKind = (k: unknown): k is AnnouncementKind =>
  typeof k === "string" && k in ANNOUNCEMENT_KINDS;
const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Lit le message stocké : JSON structuré, ou texte simple d'une ancienne annonce. */
export function parseAnnouncement(message: string): AnnouncementData {
  if (message.trimStart().startsWith("{")) {
    try {
      const raw = JSON.parse(message) as Record<string, unknown>;
      if (raw && raw.v === 1) {
        const steps = Array.isArray(raw.steps) ? raw.steps : [];
        return {
          title: str(raw.title),
          kind: isKind(raw.kind) ? raw.kind : "news",
          intro: str(raw.intro),
          steps: steps.map((s) => {
            const o = (s ?? {}) as Record<string, unknown>;
            return { icon: str(o.icon), title: str(o.title), text: str(o.text) };
          }),
        };
      }
    } catch {
      // pas du JSON : texte simple
    }
  }
  return { title: "Annonce", kind: "info", intro: message, steps: [] };
}

export function serializeAnnouncement(a: AnnouncementData): string {
  return JSON.stringify({
    v: 1,
    title: a.title.trim(),
    kind: a.kind,
    intro: a.intro.trim(),
    steps: a.steps.map((s) => ({
      icon: s.icon.trim(),
      title: s.title.trim(),
      text: s.text.trim(),
    })),
  });
}

/** Message d'erreur si l'annonce n'est pas publiable, sinon null. */
export function validateAnnouncement(a: AnnouncementData): string | null {
  const L = ANNOUNCEMENT_LIMITS;
  if (!isKind(a.kind)) return "Type d'annonce invalide.";
  if (!a.title.trim()) return "Le titre est requis.";
  if (a.title.trim().length > L.title) return `Titre : ${L.title} caractères maximum.`;
  if (a.intro.trim().length > L.intro) return `Message : ${L.intro} caractères maximum.`;
  if (!a.intro.trim() && a.steps.length === 0) return "Écris un message ou ajoute au moins une étape.";
  if (a.steps.length > L.steps) return `${L.steps} étapes maximum.`;
  for (const [i, s] of a.steps.entries()) {
    if (!s.title.trim()) return `Étape ${i + 1} : le titre est requis.`;
    if (s.title.trim().length > L.stepTitle) return `Étape ${i + 1} : titre trop long (${L.stepTitle} max).`;
    if (s.icon.trim().length > L.icon) return `Étape ${i + 1} : l'icône doit être un emoji.`;
    if (!s.text.trim()) return `Étape ${i + 1} : le texte est requis.`;
    if (s.text.trim().length > L.stepText) return `Étape ${i + 1} : texte trop long (${L.stepText} max).`;
  }
  return null;
}
