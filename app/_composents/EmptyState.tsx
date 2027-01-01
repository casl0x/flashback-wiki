export default function EmptyState({
  message = "Aucun personnage ne correspond à ces filtres.",
}: {
  message?: string;
}) {
  return <p className="m-0 rounded-md bg-panel px-5 py-10 text-center text-[17px] font-medium text-soft">{message}</p>;
}
