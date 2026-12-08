"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  const text = (o: Option) =>
    o.count === undefined ? o.label : `${o.label} (${o.count})`;
  return (
    <div className="flex items-center gap-2 text-[13px] text-[#9AA0AA]">
      <span id="type-filter-label">{label}</span>
      <Select
        value={value}
        items={options.map((o) => ({ value: o.key, label: text(o) }))}
        onValueChange={(v) => {
          const o = options.find((x) => x.key === v);
          if (o) router.push(o.href);
        }}
      >
        <SelectTrigger
          aria-labelledby="type-filter-label"
          className="min-w-52 font-semibold text-[#ECECEE]"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} align="start">
          {options.map((o) => (
            <SelectItem key={o.key} value={o.key}>
              {text(o)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
