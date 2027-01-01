"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

type Props = {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  totalItems: number;
  perPage: number;
};

export default function Pagination({
  page,
  totalPages,
  onPageChange,
  totalItems,
  perPage,
}: Props) {
  if (totalPages <= 1) return null;

  const pages = buildPages(page, totalPages);

  return (
    <div className="flex flex-wrap items-center gap-1.5 py-4 text-[16px]">
      <button
        className="flex h-11 min-w-11 items-center justify-center rounded-md bg-panel px-2 text-foreground hover:bg-raise disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
        onClick={() => onPageChange(page - 1)}
        disabled={page === 1}
        aria-label="Page précédente"
      >
        <ChevronLeft size={20} />
      </button>

      {pages.map((p, i) =>
        p === "…" ? (
          <span key={`dots-${i}`} className="px-1 text-text-faint">
            …
          </span>
        ) : (
          <button
            key={p}
            onClick={() => onPageChange(Number(p))}
            className={`flex h-11 min-w-11 items-center justify-center rounded-md px-2 font-bold transition-colors ${
              p === page
                ? "bg-foreground text-ink"
                : "bg-panel text-foreground hover:bg-raise"
            } cursor-pointer`}
            aria-current={p === page ? "page" : undefined}
          >
            {p}
          </button>
        ),
      )}

      <button
        className="flex h-11 min-w-11 items-center justify-center rounded-md bg-panel px-2 text-foreground hover:bg-raise disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
        onClick={() => onPageChange(page + 1)}
        disabled={page === totalPages}
        aria-label="Page suivante"
      >
        <ChevronRight size={20} />
      </button>

      <span className="ml-auto text-[15px] text-soft">
        {totalItems} personnages, {perPage} par page
      </span>
    </div>
  );
}

function buildPages(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const pages: (number | "…")[] = [1];

  if (current > 3) pages.push("…");

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);

  if (current < total - 2) pages.push("…");
  pages.push(total);

  return pages;
}
