import { contextPath, translateOr, useTranslate } from "@/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/ui";
import { Link } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import type { ExistingTicket } from "../../utils/raise-ticket";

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
    <AlertDialog open={tickets.length > 0}>
      <AlertDialogContent className="max-w-md rounded-xl">
        <AlertDialogHeader className="items-center text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-warning-100/15 text-warning-100">
            <TriangleAlert className="size-5" aria-hidden="true" />
          </span>
          <AlertDialogTitle className="text-h7 text-neutral-950">
            {translateOr(t, "IM_ALERT_POTENTIAL_DUPLICATES", "Attention")}
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-2 text-body-9 text-neutral-700">
            <span className="block">
              {translateOr(t, "IM_ALERT_POTENTIAL_DUPLICATES_DESC", "A ticket for this issue already exists.")}
            </span>
            <span className="block">
              {translateOr(t, "IM_ALERT_POTENTIAL_DUPLICATES_EXISTING", "Existing tickets")}:{" "}
              {tickets.map((ticket, index) => (
                <span key={ticket.ticketId}>
                  <Link
                    to={`/${contextPath()}/employee/im/complaint/details/${ticket.ticketId}/${ticket.ticketTenantId}`}
                    target="_blank"
                    className="font-medium text-primary-500 underline"
                  >
                    {ticket.ticketId}
                  </Link>
                  {index < tickets.length - 1 ? ", " : ""}
                </span>
              ))}
            </span>
            <span className="block">
              {translateOr(t, "IM_ALERT_POTENTIAL_DUPLICATES_ACTION_DESC", "Do you still want to raise a new ticket?")}
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="sm:justify-center">
          <AlertDialogCancel onClick={onContinue} className="h-9 rounded-lg px-6">
            {translateOr(t, "TL_COMMON_YES", "Yes")}
          </AlertDialogCancel>
          <AlertDialogAction onClick={onLeave} className="h-9 rounded-lg px-6">
            {translateOr(t, "TL_COMMON_NO", "No")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
