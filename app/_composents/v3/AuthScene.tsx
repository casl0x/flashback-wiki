import { cloudinaryUrl } from "@/lib/cloudinary";
import { textOn } from "@/lib/color";
import { getHomeVersions } from "@/lib/home";
import type { ReactNode } from "react";
import { FALLBACK_COLOR } from "./ui";

/** Écran de connexion et d'arrivée : aplat de la version en cours, trois persos, le formulaire à côté. */
export async function AuthScene({ title, children }: { title: string; children: ReactNode }) {
  const versions = await getHomeVersions().catch(() => []);
  const v = versions.find((x) => x.enCours) ?? versions.at(-1);
  const bg = v?.color || FALLBACK_COLOR;
  return (
    <main className="grid bg-ink lg:min-h-[calc(100svh-72px)] lg:grid-cols-[1.2fr_1fr]">
      <section
        className="relative flex flex-col justify-between gap-8 overflow-hidden px-5 pt-8 sm:px-10 lg:pt-14"
        style={{ background: bg, color: textOn(bg) }}
      >
        <p className="display m-0 max-w-170 text-[clamp(46px,7.6vw,124px)]">{title}</p>
        {v && v.faces.length > 0 && (
          <div aria-hidden className="hidden grid-cols-3 gap-3 lg:grid">
            {v.faces.slice(0, 3).map((f) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={f.id}
                src={cloudinaryUrl(f.imageUrl, "w_500,h_600,c_fill,g_auto,q_auto")}
                alt=""
                className="aspect-[5/6] w-full rounded-t-md object-cover object-top"
              />
            ))}
          </div>
        )}
        <span className="h-0 lg:hidden" />
      </section>
      <section className="flex flex-col items-center justify-center px-4 py-10 sm:px-10">{children}</section>
    </main>
  );
}
