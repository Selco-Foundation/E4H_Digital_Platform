import { translateOr, useTranslate } from "@/shared";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, splitButtonClasses } from "@/ui";
import { ChevronUp } from "lucide-react";
import { fillPlaceholders } from "../../utils/mobile-change-review";
import { actionMenuLabel, type ActionUsageMap, type TicketAction } from "../../utils/ticket-actions";

interface TakeActionMenuProps {
  actions: TicketAction[];
  onSelect: (action: TicketAction) => void;
  /** The ticket's state, for labels that depend on it (Assign back to the vendor, and so on). */
  currentState?: string;
  /** How much of a limited action's allowance is used, shown beside it as "(1 of 3 used)". */
  usage?: ActionUsageMap;
}

/** "Take action | ⌃": opens the user's workflow actions upwards, as micro-ui's action bar menu. */
export function TakeActionMenu({ actions, onSelect, currentState, usage }: TakeActionMenuProps) {
  const { t } = useTranslate();
  // The style guide's Primary Split at the Medium size: one button, so either segment opens the menu.
  const split = splitButtonClasses("default", "lg");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={split.root}>
          <span className={split.label}>{translateOr(t, "WF_TAKE_ACTION", "Take action")}</span>
          <span className={split.trigger}>
            <span className={split.divider} aria-hidden="true" />
            {/* The menu opens upwards: the arrow points up while closed and down while open. */}
            <ChevronUp className="transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="end"
        sideOffset={12}
        collisionPadding={16}
        // Long labels wrap rather than running off a narrow screen.
        className="max-w-(--radix-dropdown-menu-content-available-width) min-w-52 rounded-lg border-neutral-200 bg-neutral-25 p-1 shadow-floating"
      >
        {actions.map((action) => {
          const label = actionMenuLabel(action, currentState);
          const used = usage?.[action];
          return (
            <DropdownMenuItem
              key={action}
              onSelect={() => onSelect(action)}
              className="cursor-pointer rounded-md px-4 py-3 text-body-9 text-neutral-950 focus:bg-primary-50 focus:text-neutral-950"
            >
              {translateOr(t, label.key, label.fallback)}
              {used &&
                ` (${fillPlaceholders(translateOr(t, "IM_SEND_BACKS_USED", "{{used}} of {{max}} used"), {
                  used: String(used.used),
                  max: String(used.limit),
                })})`}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
