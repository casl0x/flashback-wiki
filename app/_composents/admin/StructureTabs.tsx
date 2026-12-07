import { LinkTabs, PageHeader } from "./ui";

const TABS = [
  { href: "/admin/grade-modeles", label: "Modèles de grades" },
  { href: "/admin/section-modeles", label: "Modèles de sections" },
  { href: "/admin/categories", label: "Catégories" },
] as const;

/** En-tête commun de « Modèles & catégories » : trois pages réunies sous des onglets. */
export default function StructureTabs({ active, meta }: { active: (typeof TABS)[number]["href"]; meta: string }) {
  return (
    <>
      <PageHeader title="Modèles & catégories" meta={meta} />
      <LinkTabs tabs={TABS.map((t) => ({ href: t.href, label: t.label, active: t.href === active }))} />
    </>
  );
}
