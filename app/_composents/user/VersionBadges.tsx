import type { VersionBadge } from "@/lib/version-badges";
import { textOn } from "@/lib/color";
import { Palette } from "lucide-react";

/** Pastille d'une version, à la couleur de la version. */
export function VersionPill({
  version,
  kind,
}: {
  version: VersionBadge;
  kind: "contributor" | "creator";
}) {
  const title =
    kind === "creator"
      ? `Créateur sur ${version.label}`
      : `Contributeur sur ${version.label}`;
  return (
    <span
      title={title}
      aria-label={title}
      className="inline-flex items-center gap-1 rounded-sm px-2 py-1 font-display text-[16px] leading-none"
      style={{ background: version.color, color: textOn(version.color) }}
    >
      {kind === "creator" && <Palette className="h-3 w-3" aria-hidden />}
      {version.id}
    </span>
  );
}
