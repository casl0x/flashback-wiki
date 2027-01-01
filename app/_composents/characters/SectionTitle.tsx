import { cn } from "@/lib/utils";

type Props = { id: string; children: React.ReactNode; className?: string };

export default function SectionTitle({ id, children, className }: Props) {
  return (
    <h2 id={id} className={cn("h2-v3 m-0", className)}>
      {children}
    </h2>
  );
}
