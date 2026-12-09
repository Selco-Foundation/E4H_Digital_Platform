import {
  contextPath,
  employeeHomePath,
  translateOr,
  useAuthStore,
  useTranslate,
} from "@/shared";
import { Button, Skeleton } from "@/ui";
import { Navigate, useNavigate } from "@tanstack/react-router";
import { ClipboardList, Eye, Factory, Info, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { PageHeader } from "../../components/common/PageHeader";
import { SubmittingOverlay } from "../../components/common/SubmittingOverlay";
import { ExistingTicketDialog } from "../../components/raise/ExistingTicketDialog";
import { RaiseTicketForm } from "../../components/raise/RaiseTicketForm";
import { TicketSubmittedDialog } from "../../components/raise/TicketSubmittedDialog";
import {
  ComponentStep,
  DetailsStep,
  ObservationStep,
  PreviewStep,
} from "../../components/raise/RaiseTicketSteps";
import { StepCard } from "../../components/raise/StepCard";
import { WizardProgress } from "../../components/raise/WizardProgress";
import { IM_ROUTES } from "../../constants/routes";
import { useRaiseTicket } from "../../hooks/use-raise-ticket";
import { canCreateIncident, usesSingleRaiseForm } from "../../utils/access";

const TOTAL_STEPS = 4;

/**
 * Raise a Ticket, with micro-ui's ticket creation behind it: the Figma's four-step wizard for
 * facility users, and one form for CRM, who raise tickets often and know the fields.
 */
export function CreateIncidentPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const inboxPath = `/${contextPath()}${IM_ROUTES.inbox}`;
  const singleForm = usesSingleRaiseForm(user?.roles);
  const ticket = useRaiseTicket(singleForm ? "form" : "wizard");

  // Only a complainant raises tickets (micro-ui gates the page the same way).
  if (!canCreateIncident(user?.roles)) {
    return <Navigate to={inboxPath} replace />;
  }

  const steps: Record<number, { name: string; icon: LucideIcon; heading: string; body: ReactNode }> = {
    1: {
      name: translateOr(t, "IM_STEP_SELECT_COMPONENT", "Select Component"),
      icon: Factory,
      heading: translateOr(t, "IM_SELECT_COMPONENT_HEADER", "Please select the component"),
      body: <ComponentStep ticket={ticket} />,
    },
    2: {
      name: translateOr(t, "IM_STEP_REVIEW_OBSERVATIONS", "Review Observations"),
      icon: ClipboardList,
      heading: translateOr(t, "IM_OBSERVATIONS_HEADER", "Observations are based on component selected"),
      body: <ObservationStep ticket={ticket} />,
    },
    3: {
      name: translateOr(t, "IM_STEP_ADDITIONAL_DETAILS", "Additional Details"),
      icon: Info,
      heading: translateOr(
        t,
        "IM_ADDITIONAL_DETAILS_HEADER",
        "Please add comments, photos/videos which will further support in troubleshooting",
      ),
      body: <DetailsStep ticket={ticket} />,
    },
    4: {
      name: translateOr(t, "IM_STEP_PREVIEW_SUBMIT", "Preview & Submit"),
      icon: Eye,
      heading: translateOr(t, "IM_PREVIEW_HEADER", "Preview the information & submit"),
      body: <PreviewStep ticket={ticket} />,
    },
  };
  const current = steps[ticket.step];
  const isLastStep = ticket.step === TOTAL_STEPS;
  const busy = ticket.isCheckingDuplicates || ticket.submit.isPending;

  const goToInbox = () => void navigate({ to: inboxPath });

  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader
        title={translateOr(t, "IM_RAISE_A_TICKET", "Raise a Ticket")}
        breadcrumbs={[
          { label: translateOr(t, "CS_COMMON_HOME", "Home"), to: employeeHomePath() },
          { label: translateOr(t, "IM_VIEW_ALL_TICKETS", "View all tickets"), to: inboxPath },
          { label: translateOr(t, "IM_BREADCRUMB_RAISE_TICKET", "Raise ticket") },
        ]}
      />

      {singleForm ? (
        <RaiseTicketForm ticket={ticket} onCancel={goToInbox} />
      ) : (
        <>
          <WizardProgress step={ticket.step} total={TOTAL_STEPS} title={current.name} />

          <StepCard
            icon={current.icon}
            title={current.heading}
            footer={
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-lg px-4 text-body-7"
                  onClick={ticket.step === 1 ? goToInbox : ticket.back}
                  disabled={busy}
                >
                  {translateOr(t, "CS_COMMON_BACK", "Back")}
                </Button>
                <Button
                  type="button"
                  className="h-10 rounded-lg px-4 text-body-7"
                  onClick={ticket.next}
                  disabled={!ticket.canContinue || busy || ticket.isLoading}
                >
                  {isLastStep
                    ? translateOr(t, "IM_SUBMIT_TICKET", "Submit Ticket")
                    : translateOr(t, "CS_COMMON_NEXT", "Next")}
                </Button>
              </>
            }
          >
            {ticket.isLoading ? <Skeleton className="h-32 w-full" /> : current.body}
          </StepCard>
        </>
      )}

      <ExistingTicketDialog
        tickets={ticket.existingTickets}
        onContinue={ticket.continueDespiteExisting}
        onLeave={goToInbox}
      />

      {/* The form's Submit also runs the existing-ticket check, so it covers that wait too. */}
      <SubmittingOverlay
        open={singleForm ? busy : ticket.submit.isPending}
        title={translateOr(t, "IM_SUBMITTING_TICKET", "Submitting your ticket")}
        description={translateOr(t, "IM_SUBMITTING_DESC", "Please wait. Don't refresh or close this page.")}
      />

      <TicketSubmittedDialog ticketId={ticket.submittedTicketId} />
    </div>
  );
}
