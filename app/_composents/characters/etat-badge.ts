import type { EtatAffiche } from "@/lib/etat-vie";

/** Libellé et couleur des états autres que « en vie ». */
export const ETAT_BADGE: Record<
  Exclude<EtatAffiche, "EN_VIE">,
  { label: string; className: string }
> = {
  MORT: { label: "Mort·e", className: "text-[#FF8A8E]" },
  PARTI: { label: "Parti·e", className: "text-[#F4EEFF]" },
  DISPARU: { label: "Disparu·e", className: "text-[#F6B26B]" },
  PRISON: { label: "En prison", className: "text-[#CDB4FF]" },
  INACTIF: { label: "Inactif·ve", className: "text-[#CDB4FF]" },
};
