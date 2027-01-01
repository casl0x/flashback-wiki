import { getLeaderboard, type LeaderboardEntry } from "@/lib/public-profile";
import { profileHref } from "@/lib/utils";
import Link from "next/link";

/** Les quatre premiers du classement, en barres. N'affiche rien s'il est vide ou indisponible. */
export default async function TopContributors() {
  let top: LeaderboardEntry[] = [];
  try {
    top = (await getLeaderboard()).slice(0, 4);
  } catch {
    return null;
  }
  if (top.length === 0) return null;
  const max = Math.max(...top.map((e) => e.points), 1);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h2 className="h2-v3">Merci à eux</h2>
      <ol className="m-0 flex list-none flex-col p-0">
        {top.map((e) => (
          <li key={e.pseudo}>
            <Link
              href={profileHref(e.pseudo)}
              className="flex min-h-12 items-center gap-3.5 rounded-md text-foreground no-underline hover:bg-panel"
            >
              <span className="w-7 flex-none font-display text-[30px] leading-none text-lilac">{e.rank}</span>
              <strong className="w-24 flex-none truncate">{e.pseudo}</strong>
              <span aria-hidden className="h-3.5 min-w-0 flex-1 rounded-[2px] bg-raise">
                <span
                  className="block h-3.5 rounded-[2px] bg-lilac"
                  style={{ width: `${Math.max(3, Math.round((e.points / max) * 100))}%` }}
                />
              </span>
              <span className="w-18 flex-none text-right text-[15px]">{e.points} pts</span>
            </Link>
          </li>
        ))}
      </ol>
      <Link href="/classement" className="self-start py-2 font-semibold text-lilac underline underline-offset-4 hover:text-white">
        Voir le classement
      </Link>
    </div>
  );
}
