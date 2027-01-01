import { toneStyle } from "@/lib/notification-kinds";
import { AlertTriangle, Info, XCircle } from "lucide-react";
import Link from "next/link";

export type InlineNoticeTone = "info" | "warning" | "error";

type InlineNoticeAction = { label: string; href: string } | { render: React.ReactNode };

const ICONS: Record<InlineNoticeTone, typeof Info> = {
  info: Info,
  warning: AlertTriangle,
  error: XCircle,
};

/** Bandeau de page (fiche, section…), distinct des toasts et de la cloche. */
export function InlineNotice({
  tone,
  children,
  action,
}: {
  tone: InlineNoticeTone;
  children: React.ReactNode;
  action?: InlineNoticeAction;
}) {
  const style = toneStyle(tone);
  const Icon = ICONS[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className="flex items-start gap-3 rounded-md p-4 text-[16px] leading-snug text-foreground"
      style={{ background: style.bg }}
    >
      <Icon className="mt-0.5 h-5 w-5 flex-none" style={{ color: style.color }} aria-hidden />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
        <span>{children}</span>
        {action &&
          ("href" in action ? (
            <Link
              href={action.href}
              className="font-semibold underline"
              style={{ color: style.color }}
            >
              {action.label}
            </Link>
          ) : (
            action.render
          ))}
      </div>
    </div>
  );
}
