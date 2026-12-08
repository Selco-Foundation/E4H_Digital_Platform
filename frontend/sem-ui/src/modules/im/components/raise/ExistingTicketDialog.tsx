import { contextPath, translateOr, useTranslate } from "@/shared";
import { Button } from "@/ui";
import { Link } from "@tanstack/react-router";
import type { ExistingTicket } from "../../utils/raise-ticket";
import { StatusDialog } from "../common/StatusDialog";

interface ExistingTicketDialogProps {
  tickets: ExistingTicket[];
  /** "Yes": raise this ticket anyway. */
  onContinue: () => void;
  /** "No": leave, back to the ticket list. */
  onLeave: () => void;
}

/** "Attention": open tickets already exist for this facility, component and observation. */
export function ExistingTicketDialog({ tickets, onContinue, onLeave }: ExistingTicketDialogProps) {
  const { t } = useTranslate();

  return (
    <StatusDialog
      open={tickets.length > 0}
      tone="warning"
      title={translateOr(t, "IM_ATTENTION", "Attention")}
      actions={
        <>
          <Button variant="outline" className="h-10 flex-1" onClick={onLeave}>
            {translateOr(t, "TL_COMMON_NO", "No")}
          </Button>
          <Button className="h-10 flex-1" onClick={onContinue}>
            {translateOr(t, "TL_COMMON_YES", "Yes")}
          </Button>
        </>
      }
    >
      <p>
        {translateOr(t, "IM_TICKET_NO", "Ticket No.")}{" "}
        {tickets.map((ticket, index) => (
          <span key={ticket.ticketId}>
            <Link
              to={`/${contextPath()}/employee/im/complaint/details/${ticket.ticketId}/${ticket.ticketTenantId}`}
              target="_blank"
              className="text-primary-500 underline"
            >
              {ticket.ticketId}
            </Link>
            {index < tickets.length - 1 ? ", " : " "}
          </span>
        ))}
        {translateOr(t, "IM_ALREADY_EXISTS", "already exists")}
      </p>
      <p>
        {translateOr(t, "IM_PROCEED_WITH_NEW_TICKET", "Would you still like to proceed with creating a new ticket?")}
      </p>
    </StatusDialog>
  );
}
