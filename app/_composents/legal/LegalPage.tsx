import { posterSize } from "@/app/_composents/v3/ui";
import { LEGAL_EMAIL, LEGAL_UPDATED_AT } from "@/lib/legal";
import { LegalNav } from "./LegalNav";

/** Mise en page commune des pages légales : titre, menu des trois pages, sections. */
export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="wrap-v3 flex flex-col gap-8 pb-16 pt-10">
      <header className="flex flex-col gap-3">
        <h1 className="display poster-title m-0" style={posterSize(title, 112, 0.5)}>
          {title}
        </h1>
        <p className="m-0 text-soft">Dernière mise à jour : {LEGAL_UPDATED_AT}</p>
      </header>
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-16">
        <LegalNav />
        <div className="flex min-w-0 max-w-180 flex-1 flex-col gap-10">
          {intro && (
            <div className="rounded-md bg-lilac p-6 text-[17px] leading-relaxed text-ink [&_a]:font-bold [&_a]:text-ink [&_a]:underline [&_a]:underline-offset-4 [&_p]:m-0 [&_strong]:text-ink">
              {intro}
            </div>
          )}
          {children}
        </div>
      </div>
    </main>
  );
}

export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="display m-0 text-[30px] leading-[1.1]">{title}</h2>
      <div className="flex flex-col gap-3 text-[17px] leading-relaxed wrap-break-word text-text-secondary [&_a]:text-lilac [&_a]:underline [&_a]:underline-offset-4 [&_li]:ml-5 [&_li]:list-disc [&_p]:m-0 [&_strong]:text-foreground">
        {children}
      </div>
    </section>
  );
}

export function MailLink() {
  return <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;
}
