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
      className="flex items-center gap-4 rounded-[10px] border border-[#23262D] bg-[#15171B] p-3.5 hover:border-[#3A3E47] sm:gap-4.5"
    >
      <span
        className="relative flex h-17 w-30 flex-none flex-col items-center justify-center gap-1.5 overflow-hidden rounded-md bg-[#22252B] sm:h-24 sm:w-42"
        style={{ color }}
      >
        {thumb ? (
          <Image src={thumb} alt="" fill unoptimized sizes="168px" className="object-cover" />
        ) : (
          <>
            <svg aria-hidden width="34" height="24" viewBox="0 0 34 24" fill="currentColor">
              <rect width="34" height="24" rx="6" />
              <path d="M14 7l7 5-7 5z" fill="#0E0F12" />
            </svg>
            <span className="max-w-full truncate px-2 text-[11px] font-semibold uppercase tracking-wide">
              {label}
            </span>
          </>
        )}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="line-clamp-2 text-[16px] font-semibold sm:text-[18px]">{title}</span>
        <span className="truncate text-[14px] text-[#A3A8B3]">Ouvre {label} ↗</span>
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
