import { LEGAL_EMAIL, LEGAL_UPDATED_AT } from "@/lib/legal";
import { anton } from "@/lib/fonts";
import { cn } from "@/lib/utils";

/** Mise en page commune des pages légales : titre, date de mise à jour, sections. */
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
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10 sm:px-5">
      <header className="flex flex-col gap-3">
        <p className="text-[11px] uppercase tracking-[0.22em] text-text-faint">
          Informations légales
        </p>
        <h1
          className={cn(
            anton.className,
            "text-[clamp(28px,5vw,44px)] uppercase leading-none text-text-primary",
          )}
        >
          {title}
        </h1>
        <p className="text-xs text-text-muted">
          Dernière mise à jour : {LEGAL_UPDATED_AT}
        </p>
        {intro && (
          <div className="text-sm leading-relaxed text-text-secondary">{intro}</div>
        )}
      </header>
      <div className="flex flex-col gap-8">{children}</div>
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
    <section className="flex flex-col gap-3 border-t border-border pt-6">
      <h2 className="font-display text-lg font-bold text-text-primary">{title}</h2>
      <div className="flex flex-col gap-3 text-sm leading-relaxed text-text-secondary [&_a]:text-accent-light [&_a]:underline [&_a]:underline-offset-2 [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-text-primary">
        {children}
      </div>
    </section>
  );
}

export function MailLink() {
  return <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;
}
