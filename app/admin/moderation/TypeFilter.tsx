"use client";

import { useRouter } from "next/navigation";

type Option = { key: string; label: string; count?: number; href: string };

/** Filtre par type : une liste déroulante qui change l'adresse (le filtrage se fait côté serveur). */
export function TypeFilter({
  label,
  options,
  value,
}: {
  label: string;
  options: Option[];
  value: string;
}) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-[13px] text-[#9AA0AA]">
      {label}
      <select
        value={value}
        onChange={(e) => {
          const o = options.find((x) => x.key === e.target.value);
          if (o) router.push(o.href);
        }}
        className="h-9 rounded-lg border border-[#23262D] bg-[#15171B] px-3 text-[13px] font-semibold text-[#ECECEE] outline-none focus:border-[#2F6FEB]"
      >
        {options.map((o) => (
          <option key={o.key} value={o.key}>
            {o.count === undefined ? o.label : `${o.label} (${o.count})`}
          </option>
        ))}
      </select>
    </label>
  );
}
