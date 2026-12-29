import { translateOr, useTranslate, type BoundaryHierarchy } from "@/shared";
import {
  DIALOG_CONTENT,
  DIALOG_TITLE,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogScrim,
  DialogTitle,
  Skeleton,
  cn,
  useBodyScrollLock,
} from "@/ui";
import type { ReactNode } from "react";
import { useFaBoundaries } from "../../hooks/use-fa-boundaries";
import { useFacilityMasters } from "../../hooks/use-facility-masters";
import type { FacilityMasters } from "../../types/facility";

interface FacilityDialogProps {
  open: boolean;
  title: string;
  isSaving: boolean;
  onClose: () => void;
  /** The dialog's content, once what the form picks from has loaded. Mounted only while open. */
  children: (lookups: { masters: FacilityMasters; hierarchy: BoundaryHierarchy | undefined }) => ReactNode;
}

/** The dialog around the Add and Edit Facility forms. */
export function FacilityDialog({ open, title, isSaving, onClose, children }: FacilityDialogProps) {
  // Not modal, so that the long lists opened from the form can be scrolled; see useBodyScrollLock.
  useBodyScrollLock(open);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isSaving && onClose()} modal={false}>
      <DialogScrim open={open} onDismiss={() => {}} />
      <DialogContent
        aria-describedby={undefined}
        className={cn(DIALOG_CONTENT, "sm:max-w-3xl")}
        // A click beside a form this long shouldn't throw away what was entered.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader className="text-left">
          <DialogTitle className={DIALOG_TITLE}>{title}</DialogTitle>
        </DialogHeader>
        <FacilityLookups>{children}</FacilityLookups>
      </DialogContent>
    </Dialog>
  );
}

function FacilityLookups({ children }: Pick<FacilityDialogProps, "children">) {
  const { t } = useTranslate();
  const masters = useFacilityMasters();
  const boundaries = useFaBoundaries();

  if (masters.isError) {
    return (
      <p role="alert" className="py-10 text-center text-body-9 text-destructive">
        {translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results")}
      </p>
    );
  }
  // An edit can go ahead without the boundaries: the facility keeps its place.
  if (!masters.data || (!boundaries.data && !boundaries.isError)) {
    return <Skeleton className="h-64 w-full" />;
  }
  return children({ masters: masters.data, hierarchy: boundaries.data });
}
