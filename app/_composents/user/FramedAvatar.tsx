import type { AvatarFrame } from "@/lib/cosmetics";
import { cn } from "@/lib/utils";

/**
 * Entoure un avatar rond du cadre choisi par le membre. Sans cadre, rend l'avatar tel quel.
 * `ring` : épaisseur de l'anneau en pixels ; `gap` : liseré (couleur du fond) entre l'anneau et la photo,
 * à passer à `null` si l'avatar a déjà sa propre bordure.
 */
export function FramedAvatar({
  frame,
  ring = 3,
  gap = "#15171B",
  className,
  children,
}: {
  frame: AvatarFrame | null;
  ring?: number;
  gap?: string | null;
  className?: string;
  children: React.ReactNode;
}) {
  if (!frame) return <>{children}</>;
  return (
    <span
      className={cn("relative inline-flex flex-none rounded-full", className)}
      style={{
        padding: ring,
        boxShadow: frame.glow ? `0 0 ${ring * 4}px ${frame.glow}` : undefined,
      }}
      title={`Cadre ${frame.label}`}
    >
      <span aria-hidden className="absolute inset-0 overflow-hidden rounded-full">
        <span
          className={cn("absolute inset-0", frame.animated && "frame-spin")}
          style={{ background: frame.background }}
        />
      </span>
      <span
        className="relative flex rounded-full"
        style={gap ? { padding: 2, background: gap } : undefined}
      >
        {children}
      </span>
    </span>
  );
}
