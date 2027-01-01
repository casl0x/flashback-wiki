import { Poster } from "@/app/_composents/v3/ui";
import type { FavoriteItem } from "@/lib/favorite-items";

/** Joueurs et personnages favoris, en deux listes (le champ `kind` les différencie). */
export function FavoritesGrid({ items }: { items: FavoriteItem[] }) {
  const characters = items.filter((i) => i.kind === "CHARACTER");
  const players = items.filter((i) => i.kind === "PLAYER");

  return (
    <div className="flex flex-col gap-6">
      {characters.length > 0 && <FavoriteGroup title="Personnages" items={characters} />}
      {players.length > 0 && <FavoriteGroup title="Joueurs" items={players} />}
    </div>
  );
}

function FavoriteGroup({ title, items }: { title: string; items: FavoriteItem[] }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="m-0 font-serif text-[18px] font-bold">
        {title} <span className="font-normal text-soft">{items.length}</span>
      </h3>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(170px,46%),1fr))] gap-3.5">
        {items.map((i) => (
          <Poster
            key={`${i.kind}-${i.id}`}
            href={i.kind === "PLAYER" ? `/joueurs/${i.id}` : `/personnages/${i.id}`}
            nom={i.name}
            imageUrl={i.imageUrl}
            versions={[]}
          />
        ))}
      </div>
    </div>
  );
}
