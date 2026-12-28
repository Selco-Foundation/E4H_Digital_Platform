import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { Card } from "./ui/card";

export interface StatTileProps {
  icon: ReactNode;
  iconClassName?: string;
  label: string;
  value: string | number;
  link?: string;
}

export function StatTile({ icon, iconClassName, label, value, link }: StatTileProps) {
  const card = (
    // Home design: 12px corners, 0.5px Neutral_200 border, and the design's own "shadow-xs"
    // (0 1px 2px rgb(10 13 18 / 5%)). That shadow is not one of the style guide's three, so it is
    // written out here rather than as a token. On desktop the tiles share the row equally
    // (346.67px each across 1096px), 104px tall with 4px between the label and the value.
    <Card className="sem-card min-w-0 flex-1 flex-col items-center gap-2 rounded-[12px] border-[0.5px] border-border px-3 py-4 text-center shadow-[0_1px_2px_0_rgb(10_13_18/0.05)] lg:min-w-64 lg:flex-row lg:items-center lg:gap-3 lg:px-4 lg:py-5 lg:text-left">
      <div
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary lg:h-12 lg:w-12",
          iconClassName,
        )}
      >
        {icon}
      </div>
      <div className="lg:flex lg:flex-col lg:gap-1">
        <p className="text-xs leading-4 font-normal text-ink-600 lg:text-base lg:leading-6">
          {label}
        </p>
        <p className="text-xl leading-7 font-normal text-ink-950 lg:text-2xl lg:leading-9">
          {value}
        </p>
      </div>
    </Card>
  );

  if (!link) {
    return card;
  }

  return (
    <Link
      to={link}
      className="block min-w-0 flex-1 transition-opacity hover:opacity-90 lg:min-w-64"
    >
      {card}
    </Link>
  );
}
