import { translateOr, useTranslate } from "@/shared";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/ui";
import { ChevronDown } from "lucide-react";
import { actionMenuLabel, type TicketAction } from "../../utils/ticket-actions";

interface TakeActionMenuProps {
  actions: TicketAction[];
  onSelect: (action: TicketAction) => void;
}

/** "Take action | ⌄": opens the user's workflow actions upwards, as micro-ui's action bar menu. */
export function TakeActionMenu({ actions, onSelect }: TakeActionMenuProps) {
  const { t } = useTranslate();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button className="h-10 gap-3 rounded-lg pr-4 pl-6 text-body-7">
          {translateOr(t, "WF_TAKE_ACTION", "Take action")}
          <span className="h-6 w-px bg-neutral-25/70" aria-hidden="true" />
          <ChevronDown className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="end"
        sideOffset={12}
        className="min-w-52 rounded-lg border-neutral-200 bg-neutral-25 p-1 shadow-floating"
      >
        {actions.map((action) => {
          const label = actionMenuLabel(action);
          return (
            <DropdownMenuItem
              key={action}
              onSelect={() => onSelect(action)}
              className="cursor-pointer rounded-md px-4 py-3 text-body-9 text-neutral-950 focus:bg-primary-50 focus:text-neutral-950"
            >
              {translateOr(t, label.key, label.fallback)}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
