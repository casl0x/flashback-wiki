import { getLinkPreview } from "@/lib/link-preview";
import { videoSource, youtubeThumbnail } from "@/lib/media-embed";
import Image from "next/image";

type Props = {
  url: string;
  titre: string | null;
  index: number;
  total: number;
  firstName: string;
};

type CardProps = {
  url: string;
  title: string;
  label: string;
  color: string;
  thumb: string | null;
};

function RediffusionCard({ url, title, label, color, thumb }: CardProps) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center gap-4 border-b border-line py-3.5 text-foreground no-underline sm:gap-5"
    >
      <span
        className="relative flex h-17 w-30 flex-none flex-col items-center justify-center gap-1.5 overflow-hidden rounded-md bg-[#2A2038] sm:h-24 sm:w-42"
        style={{ color }}
      >
        {thumb ? (
          <Image src={thumb} alt="" fill unoptimized sizes="168px" className="object-cover" />
        ) : (
          <>
            <svg aria-hidden width="34" height="24" viewBox="0 0 34 24" fill="currentColor">
              <rect width="34" height="24" rx="6" />
              <path d="M14 7l7 5-7 5z" fill="#130D1A" />
            </svg>
            <span className="max-w-full truncate px-2 text-[11px] font-semibold uppercase tracking-wide">
              {label}
            </span>
          </>
        )}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="line-clamp-2 text-[17px] font-bold group-hover:underline sm:text-[19px]">{title}</span>
        <span className="truncate text-[15px] text-soft">Sur {label}, nouvel onglet</span>
      </span>
    </a>
  );
}

function defaultTitle({ titre, index, total, firstName }: Props, label: string) {
  return titre || (total > 1 ? `Partie ${index + 1}` : `Revoir l’histoire de ${firstName} sur ${label}`);
}

/** Version sans lecture du site : affichée tout de suite, le temps que l'aperçu arrive. */
export function RediffusionRowFallback(props: Props) {
  const source = videoSource(props.url);
  return (
    <RediffusionCard
      url={props.url}
      title={defaultTitle(props, source.label)}
      label={source.label}
      color={source.color}
      thumb={youtubeThumbnail(props.url)}
    />
  );
}

/** Rediffusion avec aperçu : miniature YouTube, sinon image/titre/site lus sur la page (Open Graph). */
export async function RediffusionRow(props: Props) {
  const source = videoSource(props.url);
  const ytThumb = youtubeThumbnail(props.url);
  const preview = ytThumb ? null : await getLinkPreview(props.url);
  const label = preview?.siteName || source.label;
  const title = props.titre || preview?.title || defaultTitle(props, label);
  return (
    <RediffusionCard
      url={props.url}
      title={title}
      label={label}
      color={source.color}
      thumb={ytThumb ?? preview?.image ?? null}
    />
  );
}
