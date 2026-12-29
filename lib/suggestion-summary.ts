import {
  passageText,
  type CharacterPayload,
  type GroupePayload,
  type LorePayload,
  type RelationPayload,
  type SoundPayload,
} from "@/lib/suggestion-kinds";
import { GROUPE_TYPE_META } from "@/lib/groupe-types";

export type SummaryLine = { label: string; before: string | null; after: string };

const ROLE: Record<string, string> = { civil: "Civil", illegal: "Illégal" };
const ETAT: Record<string, string> = {
  EN_VIE: "En vie",
  MORT: "Mort·e",
  PARTI: "Parti·e",
  DISPARU: "Disparu·e",
  PRISON: "En prison",
};

type Sug = {
  kind: string;
  nom: string | null;
  groupe: string | null;
  grade: string | null;
  section: string | null;
  description: string | null;
  role: string | null;
  etatVie: string | null;
  joueur: string | null;
  versionId: string | null;
  lienReddif: string | null;
  imageUrl: string | null;
  payload: unknown;
};

type Char = {
  nom: string;
  role: string | null;
  etatVie: string;
  description: string | null;
  player: { pseudo: string } | null;
} | null;

/** Ce que la proposition change, ligne par ligne, pour « Mes propositions » (avant → après). */
export function summarizeSuggestion(s: Sug, c: Char): SummaryLine[] {
  const lines: SummaryLine[] = [];
  const add = (label: string, before: string | null | undefined, after: string | null | undefined) => {
    if (!after || (before ?? "") === after) return;
    lines.push({ label, before: before || null, after });
  };

  if (s.kind === "relation") {
    const p = s.payload as RelationPayload | null;
    if (p) {
      add(`${p.bNom} pour ${p.aNom}`, null, p.label);
      add(`${p.aNom} pour ${p.bNom}`, null, p.inverse);
    }
  } else if (s.kind === "lore") {
    const p = s.payload as LorePayload | null;
    if (p) {
      add("Titre", null, s.nom);
      add("Version", null, s.versionId);
      lines.push({ label: "Résumé", before: null, after: p.loreEventId ? "modifié" : p.resume });
      if (p.clips.length) add("Clips", null, `${p.clips.length} clip${p.clips.length > 1 ? "s" : ""}`);
      add("Personnages", null, p.characters.map((c) => c.nom).join(", "));
      add("Groupes", null, p.groupes.map((g) => g.nom).join(", "));
    }
  } else if (s.kind === "sound") {
    const p = s.payload as SoundPayload | null;
    if (p) {
      add("Titre", null, p.titre);
      add("Artiste", null, p.artiste);
      add("Lien", null, p.url);
      add("En feat", null, p.autres?.map((c) => c.nom).join(", "));
    }
  } else if (s.kind === "groupe") {
    const p = s.payload as GroupePayload | null;
    if (p?.groupeId) {
      if (p.description) lines.push({ label: "Description", before: null, after: "modifiée" });
      for (const gn of p.gradeNotes ?? [])
        lines.push({ label: `Explication « ${gn.nom} »`, before: null, after: gn.note || "retirée" });
      if (s.imageUrl) lines.push({ label: "Logo", before: null, after: "nouveau logo" });
      if (p.photoUrl) lines.push({ label: "Photo d’équipe", before: null, after: "nouvelle photo" });
    } else if (p) {
      add("Type", null, GROUPE_TYPE_META[p.type]?.label ?? p.type);
      add("Description", null, p.description);
      if (s.imageUrl) add("Logo", null, "ajouté");
      if (p.photoUrl) add("Photo d’équipe", null, "ajoutée");
    }
  } else {
    add("Nom", c?.nom, s.nom);
    add("Joueur", c?.player?.pseudo, s.joueur);
    add("Version du perso", null, s.versionId);
    const autre = s.payload as CharacterPayload | null;
    add("Métier", null, s.groupe);
    add("Grade du métier", null, s.grade);
    add("Section", null, s.section);
    add("Version du métier", null, autre?.versionMetier);
    add("Groupe", null, autre?.groupeAutre);
    add("Grade du groupe", null, autre?.gradeAutre);
    add("Version du groupe", null, autre?.versionAutre);
    add("Précision dans le métier", null, autre?.noteMetier);
    add("Précision dans le groupe", null, autre?.noteAutre);
    for (const p of autre?.parcours ?? [])
      lines.push({
        label: p.kind === "metier" ? "Parcours : métier" : "Parcours : groupe",
        before: null,
        after: passageText(p),
      });
    if (autre?.parcoursOrdre?.length)
      lines.push({
        label: "Ordre du parcours",
        before: null,
        after: autre.parcoursOrdre.map((o) => o.label).join(" → "),
      });
    add("Rôle", c?.role ? ROLE[c.role] : null, s.role ? ROLE[s.role] : null);
    add("État", c ? ETAT[c.etatVie] : null, s.etatVie ? ETAT[s.etatVie] : null);
    add("Rediffusion", null, s.lienReddif);
    if (s.description && s.description !== (c?.description ?? "")) {
      lines.push({ label: "Description", before: null, after: "modifiée" });
    }
    if (s.imageUrl) lines.push({ label: "Image", before: null, after: "nouvelle image" });
  }
  return lines;
}
