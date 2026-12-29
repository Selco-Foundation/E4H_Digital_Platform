import { translateOr, useTranslate } from "@/shared";
import { Badge, cn } from "@/ui";
import type { TFunction } from "i18next";

const STATUS_STYLES: Record<string, { fallback: string; className: string }> = {
  ACTIVE: { fallback: "Active", className: "bg-chip-success text-chip-success-foreground" },
  SUSPENDED: { fallback: "Suspended", className: "bg-warning text-warning-foreground" },
  INACTIVE: { fallback: "Inactive", className: "bg-destructive/10 text-destructive" },
};

export function orgStatusLabel(t: TFunction, status: string): string {
  return translateOr(t, `ORGANIZATION_STATUS_${status}`, STATUS_STYLES[status]?.fallback ?? status);
}

/** An organisation's status as a chip; "-" when it has none. */
export function OrgStatusBadge({ status }: { status?: string }) {
  const { t } = useTranslate();

  if (!status) {
    return <>-</>;
  }

  return (
    <Badge className={cn("rounded-full px-2.5", STATUS_STYLES[status]?.className ?? "bg-muted text-muted-foreground")}>
      {orgStatusLabel(t, status)}
    </Badge>
  );
}
