import {
  contextPath,
  employeeHomePath,
  translateOr,
  useAuthStore,
  useBoundary,
  useTranslate,
} from "@/shared";
import { Button, Skeleton, TopBar } from "@/ui";
import { Link } from "@tanstack/react-router";
import { Clock, FileText, Info } from "lucide-react";
import { useMemo, useState } from "react";
import { SubmittingOverlay } from "../../components/common/SubmittingOverlay";
import { StepCard } from "../../components/raise/StepCard";
import { AttachmentGallery } from "../../components/summary/AttachmentGallery";
import { TakeActionMenu } from "../../components/summary/TakeActionMenu";
import { TicketActionDialog, type ActionContext } from "../../components/summary/TicketActionDialog";
import { TicketDetailsGrid } from "../../components/summary/TicketDetailsGrid";
import { TicketTimeline } from "../../components/summary/TicketTimeline";
import { IM_ROUTES } from "../../constants/routes";
import { useComplaintDetails } from "../../hooks/use-complaint-details";
import { useTicketAction } from "../../hooks/use-ticket-action";
import { fillPlaceholders } from "../../utils/mobile-change-review";
import {
  actionMenuLabel,
  actionUsage,
  isAlreadyActioned,
  lastSparePartSubmission,
  listTicketActions,
  outOfScopeVendorUuid,
  sendBacksUsed,
  type TicketAction,
} from "../../utils/ticket-actions";
import { buildTicketTimeline, toTicketDetailFields } from "../../utils/ticket-summary";

const APPLY_ACTIONS = ["APPLY", "APPLY_THEFT", "APPLY_RMS_DEVICE"];

function useComplaintRouteParams() {
  return useMemo(() => {
    const segments = window.location.pathname.split("/").filter(Boolean);
    const detailsIndex = segments.indexOf("details");
    return {
      incidentId: detailsIndex >= 0 ? (segments[detailsIndex + 1] ?? "") : "",
      tenantId: detailsIndex >= 0 ? (segments[detailsIndex + 2] ?? "") : "",
    };
  }, []);
}

/** Ticket Summary: details, attachments and timeline, and Take Action with each role's workflow actions. */
export function ComplaintDetailsPage() {
  const { t } = useTranslate();
  const { incidentId, tenantId } = useComplaintRouteParams();
  const user = useAuthStore((state) => state.user);
  const inboxPath = `/${contextPath()}${IM_ROUTES.inbox}`;
  const [openAction, setOpenAction] = useState<TicketAction>();

  const { complaintDetails, workflowDetails, isLoading, isError } = useComplaintDetails(incidentId, tenantId);

  const timeline = useMemo(
    () =>
      complaintDetails && workflowDetails
        ? buildTicketTimeline(workflowDetails.timeline, complaintDetails.incident)
        : [],
    [complaintDetails, workflowDetails],
  );
  const actions =
    complaintDetails && workflowDetails
      ? listTicketActions(
          workflowDetails.nextActions,
          complaintDetails.incident,
          (user?.roles ?? []).flatMap((role) => (role.code ? [role.code] : [])),
        )
      : [];
  const takeAction = useTicketAction(complaintDetails);
  const boundaryCode = complaintDetails?.incident.boundaryCode;
  const boundaries = useBoundary(boundaryCode ? [boundaryCode] : []).data;

  const header = (
    <TopBar
      title={translateOr(t, "IM_TICKET_SUMMARY", "Ticket Summary")}
      breadcrumbs={[
        { label: translateOr(t, "CS_COMMON_HOME", "Home"), to: employeeHomePath() },
        { label: translateOr(t, "IM_VIEW_ALL_TICKETS", "View all tickets"), to: inboxPath },
        { label: `${translateOr(t, "IM_TICKET_NO", "Ticket No.")} ${incidentId.split("/")[0]}` },
      ]}
    />
  );

  if (isLoading) {
    return (
      <div className="space-y-4 md:space-y-6">
        {header}
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  if (!incidentId || !tenantId || isError || !complaintDetails || !workflowDetails) {
    return (
      <div className="space-y-4 md:space-y-6">
        {header}
        <p className="text-body-9 text-failure-100">
          {translateOr(t, "CS_COMMON_COMPLAINT_NOT_FOUND", "Ticket not found")}
        </p>
        <Button asChild variant="outline" size="lg">
          <Link to={inboxPath}>{translateOr(t, "IM_VIEW_ALL_TICKETS", "View all tickets")}</Link>
        </Button>
      </div>
    );
  }

  // As micro-ui: the files sent when the ticket was raised, else the ticket's own.
  const applyStep = workflowDetails.timeline.find((step) => APPLY_ACTIONS.includes(step.performedAction ?? ""));
  const images = applyStep?.thumbnailsToShow?.fullImage ?? complaintDetails.images;
  const videos = applyStep?.thumbnailsToShow?.videos ?? complaintDetails.videos;

  const latest = workflowDetails.processInstances[0];
  const actionContext: ActionContext = {
    currentState: latest?.state?.state,
    currentOwnerUuid: latest?.assignes?.[0]?.uuid,
    // The vendor may have marked it out of warranty either way: plain OOW or OOW with a spare part.
    outOfWarrantyVendorUuid: workflowDetails.processInstances.find(
      (step) => step.action === "OUT_OF_WARRANTY" || step.action === "OOW_SPARE_PART",
    )?.assigner?.uuid,
    selfUuid: user?.uuid,
    assigneeRoles:
      workflowDetails.actionState?.nextActions?.find((next) => next.action === openAction)?.assigneeRoles ?? [],
    sparePartSubmission: lastSparePartSubmission(complaintDetails.incident, workflowDetails.timeline),
    // Assign to another vendor must not offer the vendor who marked the ticket out of scope.
    excludeAssigneeUuids:
      openAction === "ASSIGN_NEW_VENDOR"
        ? [outOfScopeVendorUuid(workflowDetails.processInstances)].filter((uuid): uuid is string => Boolean(uuid))
        : undefined,
  };

  // At a review that can send the ticket back, the card says how many send-backs are used.
  const sendBacks = sendBacksUsed(
    actionContext.currentState,
    workflowDetails.nextActions,
    workflowDetails.processInstances,
  );
  const detailFields = toTicketDetailFields(complaintDetails.incident, boundaries);
  if (sendBacks) {
    detailFields.push({
      labelKey: "IM_SEND_BACKS_USED_LABEL",
      label: "Send-backs used",
      value: fillPlaceholders(translateOr(t, "IM_SEND_BACKS_COUNT", "{{used}} of {{max}}"), {
        used: sendBacks.used,
        max: sendBacks.limit,
      }),
    });
  }

  // The complainant's only action on a resolved ticket is Reopen, so it stays a plain button; other roles pick from Take action.
  const reopenOnly = actions.length === 1 && (actions[0] === "REOPEN" || actions[0] === "REOPEN_RMS");
  const reopenLabel = reopenOnly ? actionMenuLabel(actions[0]) : undefined;
  let actionButton;
  if (reopenLabel) {
    actionButton = (
      <Button size="lg" onClick={() => setOpenAction(actions[0])}>
        {translateOr(t, reopenLabel.key, reopenLabel.fallback)}
      </Button>
    );
  } else if (actions.length) {
    actionButton = (
      <TakeActionMenu
        actions={actions}
        onSelect={setOpenAction}
        currentState={actionContext.currentState}
        usage={actionUsage(workflowDetails.nextActions, actionContext.currentState)}
      />
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {header}

      <StepCard icon={FileText} title={translateOr(t, "CS_HEADER_TICKET_DETAILS", "Ticket Details")}>
        <TicketDetailsGrid fields={detailFields} />
      </StepCard>

      <StepCard icon={Info} title={translateOr(t, "IM_ATTACHMENTS", "Attachments")}>
        <AttachmentGallery images={images} videos={videos} />
      </StepCard>

      <StepCard
        icon={Clock}
        title={translateOr(t, "IM_TIMELINE", "Timeline")}
        footer={actionButton}
      >
        <TicketTimeline entries={timeline} />
      </StepCard>

      {openAction ? (
        <TicketActionDialog
          key={openAction}
          action={openAction}
          incident={complaintDetails.incident}
          context={actionContext}
          isSubmitting={takeAction.isPending}
          onClose={() => setOpenAction(undefined)}
          onSubmit={(input) =>
            takeAction.mutate(
              { action: openAction, input },
              {
                onSuccess: () => setOpenAction(undefined),
                // Someone else acted first: this action is stale, so close it and let the reloaded page show what's next.
                // Any other failure keeps the dialog open with everything entered, for a retry.
                onError: (error) => {
                  if (isAlreadyActioned(error)) {
                    setOpenAction(undefined);
                  }
                },
              },
            )
          }
        />
      ) : null}

      <SubmittingOverlay
        open={takeAction.isPending}
        title={translateOr(t, "IM_UPDATING_TICKET", "Updating the ticket")}
        description={translateOr(t, "IM_SUBMITTING_DESC", "Please wait. Don't refresh or close this page.")}
      />
    </div>
  );
}
