import { getCharacterContributors } from "@/lib/public-profile";
import { profileHref } from "@/lib/utils";
import { User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

/** Bas de fiche : membres ayant enrichi ce perso (propositions acceptées, créations). */
export default async function CharacterContributors({
  characterId,
}: {
  characterId: string;
}) {
  const contributors = await getCharacterContributors(characterId);
  if (!contributors.length) return null;

  return (
    <section aria-labelledby="contributeurs-h" className="flex flex-col gap-3">
      <h2 id="contributeurs-h" className="display m-0 text-[28px]">Fiche écrite par</h2>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {contributors.map((c) => (
          <li key={c.pseudo}>
            <Link
              href={profileHref(c.pseudo)}
              className="flex min-h-11 items-center gap-2 rounded-full bg-panel py-1 pl-1 pr-4 text-[15px] font-semibold text-foreground no-underline hover:bg-raise"
            >
              <span className="flex h-8 w-8 flex-none items-center justify-center overflow-hidden rounded-full bg-[#2A2038]">
                {c.avatarUrl ? (
                  <Image
                    src={c.avatarUrl}
                    width={32}
                    height={32}
                    alt=""
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User className="h-4 w-4 text-[#B9ABCF]" />
                )}
              </span>
              {c.pseudo}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
