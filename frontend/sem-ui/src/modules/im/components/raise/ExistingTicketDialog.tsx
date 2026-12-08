import { translateOr, useTranslate } from "@/shared";
import { Button } from "@/ui";
import type { ExistingTicket } from "../../utils/raise-ticket";
import { StatusDialog } from "../common/StatusDialog";

interface ExistingTicketDialogProps {
  tickets: ExistingTicket[];
  /** "Yes": raise this ticket anyway. */
  onContinue: () => void;
  /** "No": leave, back to the ticket list. */
  onLeave: () => void;
}

/**
 * "Attention": open tickets already exist for this facility, component and observation. The
 * ticket numbers are plain text, as in the Figma.
 */
export function ExistingTicketDialog({ tickets, onContinue, onLeave }: ExistingTicketDialogProps) {
  const { t } = useTranslate();

  return (
    <StatusDialog
      open={tickets.length > 0}
      tone="warning"
      title={translateOr(t, "IM_ATTENTION", "Attention")}
      actions={
        <>
          <Button variant="outline" className="h-10 flex-1 rounded-lg text-body-7" onClick={onLeave}>
            {translateOr(t, "TL_COMMON_NO", "No")}
          </Button>
          <Button className="h-10 flex-1 rounded-lg text-body-7" onClick={onContinue}>
            {translateOr(t, "TL_COMMON_YES", "Yes")}
          </Button>
        </>
      }
    >
      <p>
        {translateOr(t, "IM_TICKET_NO", "Ticket No.")}{" "}
        {tickets.map((ticket) => ticket.ticketId).join(", ")}{" "}
        {translateOr(t, "IM_ALREADY_EXISTS", "already exists")}
      </p>
      <p>
        {translateOr(t, "IM_PROCEED_WITH_NEW_TICKET", "Would you still like to proceed with creating a new ticket?")}
      </p>
    </StatusDialog>
  );
}
