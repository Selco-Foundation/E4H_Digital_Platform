import { translateOr, useTranslate } from "@/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  toast,
} from "@/ui";
import { useState, type ReactNode } from "react";
import { useCancelMobileChangeRequest } from "../hooks/use-cancel-mobile-change-request";
import {
  APPROVED_NOTE_DAYS,
  formatMobileChangeDate,
  formatMobileNumber,
  isWithinDays,
  MOBILE_CHANGE_STATUS,
  mobileChangeErrorMessage,
  type MobileChangeRequestView,
} from "../utils/mobile-change-request";

interface MobileChangeRequestStatusProps {
  readonly latest?: MobileChangeRequestView;
  readonly isError: boolean;
  readonly onRetry: () => void;
}

/**
 * Status of the user's latest mobile number change request on the Profile page,
 * as micro-ui's MobileChangeRequestSection shows it:
 *   PENDING  -> tile with the requested number, raised-on date and Cancel Request
 *   REJECTED -> tile with the requested number and the CRM's remark
 *   APPROVED -> a one-line note for two days after approval
 *   none / CANCELLED -> nothing
 * A failed lookup shows an error with Retry. Renders nothing while loading.
 */
export function MobileChangeRequestStatus({
  latest,
  isError,
  onRetry,
}: MobileChangeRequestStatusProps) {
  const { t } = useTranslate();
  const cancel = useCancelMobileChangeRequest();
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);

  if (isError) {
    return (
      <div className="flex flex-col items-start gap-1">
        <p className="text-sm leading-[21px] text-destructive">
          {translateOr(t, "MOBILE_CHANGE_ERR_GENERIC", "Something went wrong. Please try again")}
        </p>
        <Button type="button" variant="link" size="sm" className="px-0" onClick={onRetry}>
          {translateOr(t, "MOBILE_CHANGE_RETRY", "Retry")}
        </Button>
      </div>
    );
  }

  if (!latest) {
    return null;
  }

  if (latest.status === MOBILE_CHANGE_STATUS.APPROVED) {
    return isWithinDays(latest.actionTime, APPROVED_NOTE_DAYS) ? (
      <p className="text-sm leading-[21px] text-success-100">
        {translateOr(t, "MOBILE_CHANGE_APPROVED_INFO", "Your registered mobile number was updated on")}{" "}
        {formatMobileChangeDate(latest.actionTime)}
      </p>
    ) : null;
  }

  const confirmCancel = () => {
    if (!latest.id) {
      return;
    }
    cancel.mutate(latest.id, {
      onSuccess: () =>
        toast.success(
          translateOr(t, "MOBILE_CHANGE_CANCEL_SUCCESS", "Your request has been cancelled"),
        ),
      // NOT_PENDING here means the CRM acted first; the refetch shows the real outcome.
      onError: (error) => toast.error(mobileChangeErrorMessage(error, t)),
    });
  };

  if (latest.isPending) {
    return (
      <>
        <StatusTile
          title={translateOr(t, "MOBILE_CHANGE_REQUEST_LABEL", "Mobile number change request")}
          badge={
            <span className="sem-sla-badge-warning">
              {translateOr(t, "MOBILE_CHANGE_STATUS_PENDING", "Pending")}
            </span>
          }
          details={
            <>
              <Detail
                label={translateOr(t, "MOBILE_CHANGE_REQUESTED_NUMBER", "Requested number")}
                value={`+91 ${formatMobileNumber(latest.newMobileNumber ?? "")}`}
              />
              <Detail
                label={translateOr(t, "MOBILE_CHANGE_RAISED_ON", "Raised on")}
                value={formatMobileChangeDate(latest.createdTime)}
              />
            </>
          }
        >
          <p className="text-xs leading-[18px] text-muted-foreground">
            {translateOr(
              t,
              "MOBILE_CHANGE_PENDING_INFO",
              "Awaiting CRM approval. Your current number stays active.",
            )}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            disabled={cancel.isPending}
            onClick={() => setIsCancelConfirmOpen(true)}
          >
            {translateOr(t, "MOBILE_CHANGE_CANCEL_REQUEST", "Cancel Request")}
          </Button>
        </StatusTile>

        <AlertDialog open={isCancelConfirmOpen} onOpenChange={setIsCancelConfirmOpen}>
          <AlertDialogContent className="gap-4 rounded-xl border-0 bg-card p-6 shadow-(--shadow-floating) sm:max-w-md">
            <AlertDialogHeader className="text-left">
              <AlertDialogTitle className="text-base leading-6 font-semibold text-foreground">
                {translateOr(t, "MOBILE_CHANGE_CANCEL_CONFIRM_TITLE", "Cancel this request?")}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm leading-[21px] text-foreground">
                {translateOr(
                  t,
                  "MOBILE_CHANGE_CANCEL_CONFIRM_TEXT",
                  "Your mobile number will not be changed. You can raise a new request later.",
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="sm:justify-center">
              <AlertDialogCancel>
                {translateOr(t, "MOBILE_CHANGE_CANCEL_KEEP", "No, keep it")}
              </AlertDialogCancel>
              <AlertDialogAction onClick={confirmCancel}>
                {translateOr(t, "MOBILE_CHANGE_CANCEL_YES", "Yes, cancel request")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    );
  }

  if (latest.status === MOBILE_CHANGE_STATUS.REJECTED) {
    return (
      <StatusTile
        title={translateOr(t, "MOBILE_CHANGE_REQUEST_LABEL", "Mobile number change request")}
        badge={
          <span className="sem-sla-badge-urgent">
            {translateOr(t, "MOBILE_CHANGE_STATUS_REJECTED", "Rejected")}
          </span>
        }
        details={
          <>
            <Detail
              label={translateOr(t, "MOBILE_CHANGE_REQUESTED_NUMBER", "Requested number")}
              value={`+91 ${formatMobileNumber(latest.newMobileNumber ?? "")}`}
            />
            {latest.comment ? (
              <Detail
                label={translateOr(t, "MOBILE_CHANGE_REMARK", "CRM remark")}
                value={latest.comment}
              />
            ) : null}
          </>
        }
      >
        <p className="text-xs leading-[18px] text-muted-foreground">
          {translateOr(t, "MOBILE_CHANGE_REJECTED_INFO", "Your request was rejected by the CRM.")}
        </p>
      </StatusTile>
    );
  }

  return null;
}

function StatusTile({
  title,
  badge,
  details,
  children,
}: {
  readonly title: string;
  readonly badge: ReactNode;
  readonly details: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-primary-100 bg-info p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm leading-[21px] font-semibold text-foreground">{title}</h3>
        {badge}
      </div>
      <dl className="flex flex-col gap-1">{details}</dl>
      {children}
    </section>
  );
}

function Detail({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div className="flex gap-4 text-xs leading-[18px]">
      <dt className="w-32 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-medium wrap-anywhere text-foreground">{value}</dd>
    </div>
  );
}
