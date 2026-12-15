import { employeeHomePath, translateOr, useTranslate } from "@/shared";
import { Button } from "@/ui";
import { Link } from "@tanstack/react-router";
import { StatusDialog } from "../common/StatusDialog";

/** "Ticket Submitted": the new ticket's number and a way home. */
export function TicketSubmittedDialog({ ticketId }: { ticketId?: string }) {
  const { t } = useTranslate();

  return (
    <StatusDialog
      open={Boolean(ticketId)}
      tone="success"
      wide
      title={translateOr(t, "CS_COMMON_COMPLAINT_SUBMITTED", "Ticket Submitted")}
      actions={
        <Button asChild className="h-10 rounded-lg px-6 text-body-7">
          {/* Not CORE_COMMON_GO_TO_HOME: micro-ui's message for it is "Go back to home page". */}
          <Link to={employeeHomePath()}>{translateOr(t, "IM_GO_TO_HOME", "Go to home")}</Link>
        </Button>
      }
    >
      <p>
        {translateOr(t, "IM_TICKET_NO", "Ticket No.")} {ticketId}
      </p>
      <p>
        {translateOr(
          t,
          "ES_IM_TICKET_SUBMITTED_DESC",
          "Your ticket has been registered. You can track the ticket status by logging into this application again",
        )}
      </p>
    </StatusDialog>
  );
}
