import { translateOr, useTranslate } from "@/shared";
import { Badge } from "@/ui";

/** Marks work that corrects an earlier installation. */
export function RectificationBadge() {
  const { t } = useTranslate();
  return (
    <Badge className="bg-info px-2.5 text-info-foreground">
      {translateOr(t, "COMMON_LABEL_RECTIFICATION", "Rectification")}
    </Badge>
  );
}
