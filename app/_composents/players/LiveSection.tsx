import { FALLBACK_COLOR, Portrait } from "@/app/_composents/v3/ui";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { textOn } from "@/lib/color";
import type { PlayerListItem } from "@/lib/player-page";
import type { PlayerChannel } from "@/lib/utils";
import Link from "next/link";
import { livePreview, type LiveStatus } from "./useLiveStatus";

export type LivePlayer = {
  player: PlayerListItem;
  channel: PlayerChannel;
  status: LiveStatus;
};

const PLATFORM = { twitch: "Twitch", kick: "Kick" } as const;
const viewers = (n: number) => `${n.toLocaleString("fr-FR")} spectateur${n > 1 ? "s" : ""}`;

/** Lives en cours : le plus regardé en grand, les suivants à côté puis dessous. */
export default function LiveSection({ lives }: { lives: LivePlayer[] }) {
  if (lives.length === 0) return null;
  const [top, ...rest] = [...lives].sort((a, b) => b.status.viewerCount - a.status.viewerCount);
  const main = top.player.characters[0];
  const color = main?.color || FALLBACK_COLOR;
  const image = top.status.thumbnailUrl ? livePreview(top.status.thumbnailUrl, 1280) : (main?.imageUrl ? cloudinaryUrl(main.imageUrl, "w_1200,h_700,c_fill,g_auto,q_auto") : null);

  const row = ({ player, channel, status }: LivePlayer) => {
    const c = player.characters[0];
    return (
      <Link
        key={player.id}
        href={`/joueurs/${player.id}`}
        className="group flex min-h-28 min-w-0 items-stretch overflow-hidden rounded-md bg-panel text-foreground no-underline hover:bg-raise"
      >
        {status.thumbnailUrl ? (
          <span className="relative w-36 flex-none overflow-hidden bg-raise sm:w-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={livePreview(status.thumbnailUrl, 640)}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </span>
        ) : (
          // Pas d'aperçu fourni par la plateforme : la photo du perso, à la même place.
          <Portrait
            nom={player.pseudo}
            imageUrl={c?.imageUrl ?? player.imageUrl}
            color={c?.color}
            size={200}
            className="h-auto! w-36! rounded-none sm:w-50!"
          />
        )}
        <span className="flex min-w-0 flex-col justify-center gap-0.5 px-4 py-3">
          <strong className="display truncate text-[28px] group-hover:underline">{player.pseudo}</strong>
          <span className="text-[15px] font-bold text-[#FF8A8E]">
            {viewers(status.viewerCount)}
            {channel.platform && ` sur ${PLATFORM[channel.platform]}`}
          </span>
        </span>
      </Link>
    );
  };

  return (
    <section aria-label="En live maintenant" className="grid grid-cols-1 gap-4 lg:grid-cols-[1.5fr_1fr]">
      <Link
        href={`/joueurs/${top.player.id}`}
        className={`group flex min-w-0 flex-col overflow-hidden rounded-md no-underline ${rest.length === 0 ? "lg:col-span-2" : ""}`}
        style={{ background: color, color: textOn(color) }}
      >
        <span className="relative block aspect-video w-full overflow-hidden lg:aspect-auto lg:min-h-80 lg:flex-1">
          {image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" />
          )}
          <span className="absolute left-4 top-4 rounded-sm bg-live px-3.5 py-2 text-[16px] font-bold text-white">
            Live, {viewers(top.status.viewerCount)}
          </span>
        </span>
        <span className="px-5 py-4">
          <strong className="display wrap-break-word text-[clamp(44px,6vw,84px)] group-hover:underline">{top.player.pseudo}</strong>
        </span>
      </Link>
      {rest.length > 0 && <div className="flex flex-col gap-3">{rest.slice(0, 4).map(row)}</div>}
      {rest.length > 4 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-2 xl:grid-cols-3">{rest.slice(4).map(row)}</div>
      )}
    </section>
  );
}
