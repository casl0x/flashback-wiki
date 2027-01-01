import { FramedAvatar } from "@/app/_composents/user/FramedAvatar";
import { posterSize } from "@/app/_composents/v3/ui";
import { textOn } from "@/lib/color";
import type { AvatarFrame } from "@/lib/cosmetics";
import { profileColor } from "@/lib/profile-banner";
import { User } from "lucide-react";
import type { ReactNode } from "react";

/** En-tête de profil : la couleur du membre en aplat, sa photo encadrée, son pseudo en grand. */
export function ProfileHero({
  pseudo,
  avatarUrl,
  color,
  frame,
  title,
  aside,
  children,
}: {
  pseudo: string;
  avatarUrl: string | null;
  color: string | null | undefined;
  frame: AvatarFrame | null;
  title: string | null;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const bg = profileColor(color);
  const fg = textOn(bg);
  return (
    <section style={{ background: bg, color: fg }}>
      <div className="wrap-v3 flex flex-wrap items-center gap-x-8 gap-y-6 py-8 sm:py-12">
        <FramedAvatar frame={frame} ring={7} gap={null}>
          <span className="flex h-28 w-28 flex-none items-center justify-center overflow-hidden rounded-full border-6 border-ink bg-raise sm:h-48 sm:w-48">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <User className="h-1/3 w-1/3 text-soft" aria-hidden />
            )}
          </span>
        </FramedAvatar>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-2.5">
          <h1 className="display poster-title m-0" style={posterSize(pseudo, 140, 0.34)}>
            {pseudo}
          </h1>
          {title && <p className="m-0 text-[20px] font-bold">{title}</p>}
          {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
        </div>
        {aside && <div className="flex flex-col gap-1">{aside}</div>}
      </div>
    </section>
  );
}
