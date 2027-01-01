import { btn } from "@/app/_composents/v3/ui";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[calc(100svh-150px)] flex-col items-center justify-center gap-6 overflow-hidden bg-[#A996FF] px-4 py-12 text-ink">
      <p aria-hidden className="display m-0 text-[clamp(190px,42vw,600px)] leading-[0.95]">
        404
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4 rounded-md bg-ink p-5 text-foreground sm:-mt-28 sm:px-7">
        <h1 className="display m-0 text-[32px]">Cette page a disparu</h1>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/" className={btn.violet}>
            Retour à l&apos;accueil
          </Link>
          <Link href="/personnages" className={btn.quiet}>
            Chercher un perso
          </Link>
        </div>
      </div>
    </main>
  );
}
