import { translateOr, useTranslate } from "@/shared";
import { Button, Skeleton } from "@/ui";
import { ClipboardList, Info, MapPin } from "lucide-react";
import type { useRaiseTicket } from "../../hooks/use-raise-ticket";
import { DetailsStep, SelectField } from "./RaiseTicketSteps";
import { StepCard } from "./StepCard";

type Ticket = ReturnType<typeof useRaiseTicket>;

interface RaiseTicketFormProps {
  /** From `useRaiseTicket("form")`. */
  ticket: Ticket;
  onCancel: () => void;
}

/**
 * Raise a Ticket on one page, for CRM: micro-ui's sections (Ticket Location, Ticket Details,
 * Additional Details) in the wizard's cards and fields. The same rules apply as in the wizard;
 * the existing-ticket check runs on Submit.
 */
export function RaiseTicketForm({ ticket, onCancel }: RaiseTicketFormProps) {
  const { t } = useTranslate();
  const { values, options, set } = ticket;
  const busy = ticket.isCheckingDuplicates || ticket.submit.isPending;
  // One facility: the location is filled in and locked, as in micro-ui.
  const locationLocked = !ticket.showLocation;

  if (ticket.isLoading) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-neutral-25 p-4 shadow-default md:p-6">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <form
      className="space-y-4 md:space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        ticket.next();
      }}
    >
      <StepCard icon={MapPin} title={translateOr(t, "TICKET_LOCATION", "Ticket Location")}>
        <div className="grid gap-4 md:grid-cols-3">
          <SelectField
            label={translateOr(t, "INCIDENT_DISTRICT", "District")}
            options={options.districts}
            value={values.district}
            onChange={set.district}
            disabled={locationLocked}
          />
          <SelectField
            label={translateOr(t, "INCIDENT_BLOCK", "Block")}
            options={options.blocks}
            value={values.block}
            onChange={set.block}
            disabled={locationLocked || !values.district}
          />
          <SelectField
            label={translateOr(t, "HEALTH_CARE_CENTRE", "Facility")}
            options={options.facilities}
            value={values.facility}
            onChange={set.facility}
            disabled={locationLocked || !values.block}
          />
        </div>
      </StepCard>

      <StepCard icon={ClipboardList} title={translateOr(t, "TICKET_DETAILS", "Ticket Details")}>
        <div className="grid gap-4 md:grid-cols-3">
          <SelectField
            label={translateOr(t, "TICKET_TYPE", "Issue Type")}
            options={options.components}
            value={values.component}
            onChange={set.component}
            disabled={ticket.componentLocked}
          />
          <SelectField
            label={translateOr(t, "TICKET_SUBTYPE", "Issue Sub Type")}
            options={options.observations}
            value={values.observation}
            onChange={set.observation}
            disabled={ticket.answersLocked || !values.component}
          />
          <SelectField
            label={translateOr(t, "SYSTEM_FUNCTIONAL", "Is the Solar System Working?")}
            options={options.workingOptions}
            value={values.working}
            onChange={set.working}
            disabled={ticket.answersLocked}
          />
        </div>
      </StepCard>

      <StepCard icon={Info} title={translateOr(t, "ADDITIONAL_DETAILS", "Additional Details")}>
        <DetailsStep ticket={ticket} />
      </StepCard>

      {/* Below the cards, not inside the last one: the buttons act on the whole form. */}
      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          className="h-10 flex-1 rounded-lg px-4 text-body-7 sm:flex-none"
          onClick={onCancel}
          disabled={busy}
        >
          {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
        </Button>
        <Button
          type="submit"
          className="h-10 flex-1 rounded-lg px-4 text-body-7 sm:flex-none"
          disabled={!ticket.canContinue || busy}
        >
          {translateOr(t, "IM_SUBMIT_TICKET", "Submit Ticket")}
        </Button>
      </div>
    </form>
  );
}
