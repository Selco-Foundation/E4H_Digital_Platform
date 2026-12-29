import { translateOr, useTranslate } from "@/shared";
import {
  DIALOG_CONTENT,
  DIALOG_TITLE,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Skeleton,
  TimelineCurrentStepIcon,
  TimelineDoneStepIcon,
  cn,
} from "@/ui";
import { useAmcVisits } from "../../hooks/use-amc";
import { codeLabel } from "../../utils/labels";
import { FileLink } from "../FileLink";

/** A maintenance contract's visits, with the report of each approved one. */
export function AmcVisitsDialog({ configurationId, onClose }: { configurationId: string; onClose: () => void }) {
  const { t } = useTranslate();
  const { data: visits, isLoading, isError } = useAmcVisits(configurationId);

  let content;
  if (isLoading) {
    content = <Skeleton className="h-40 w-full" />;
  } else if (isError) {
    content = (
      <p role="alert" className="text-body-9 text-destructive">
        {translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results")}
      </p>
    );
  } else if (!visits?.length) {
    content = (
      <p className="text-body-9 text-neutral-500">{translateOr(t, "AMC_NO_VISIT_FOUND", "No visits found")}</p>
    );
  } else {
    content = (
      <ol className="max-h-[65vh] space-y-5 overflow-y-auto">
        {visits.map((visit) => {
          // A visit still in draft hasn't been scheduled yet; a lone visit is always shown as done.
          const StepIcon =
            visit.status === "DRAFT" && visits.length > 1 ? TimelineCurrentStepIcon : TimelineDoneStepIcon;
          return (
            <li key={visit.id} className="flex gap-4">
              <StepIcon className="size-6 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-body-10 text-neutral-950">{codeLabel(t, "CS_", visit.status)}</p>
                <p className="text-body-12 text-neutral-500">{visit.date}</p>
                {visit.report ? (
                  <div className="mt-2">
                    <FileLink {...visit.report} />
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent aria-describedby={undefined} className={cn(DIALOG_CONTENT, "sm:max-w-2xl")}>
        <DialogHeader className="text-left">
          <DialogTitle className={DIALOG_TITLE}>{translateOr(t, "AMC_VISITS", "AMC Visits")}</DialogTitle>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}
