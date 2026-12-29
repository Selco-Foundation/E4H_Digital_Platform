import { useEffect } from "react";
import { Loader2Icon } from "./icons";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";

interface SubmittingOverlayProps {
  /** While true, the screen is covered and leaving the page asks first. */
  open: boolean;
  title: string;
  description: string;
}

/**
 * Covers the screen while a save is on its way to the server, so the user doesn't click on,
 * reload or leave mid-request. In im's StatusDialog look (24px corners, a 60px icon circle).
 */
export function SubmittingOverlay({ open, title, description }: SubmittingOverlayProps) {
  // A reload or tab close would lose the request, so the browser asks before leaving.
  useEffect(() => {
    if (!open) return;
    const confirmLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Older browsers only ask when returnValue is set.
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", confirmLeave);
    return () => window.removeEventListener("beforeunload", confirmLeave);
  }, [open]);

  return (
    <AlertDialog open={open}>
      <AlertDialogContent
        // No buttons, so Escape must not close it either.
        onEscapeKeyDown={(event) => event.preventDefault()}
        className="max-w-[calc(100%-2rem)] gap-6 rounded-[24px] bg-neutral-25 p-6 sm:max-w-[367px]"
      >
        <AlertDialogHeader className="items-center gap-3 text-center sm:text-center" aria-live="polite">
          <span className="flex size-[60px] items-center justify-center rounded-full bg-primary-50 text-primary-600">
            <Loader2Icon className="size-[30px] animate-spin" aria-hidden="true" />
          </span>
          <AlertDialogTitle className="text-h7 text-neutral-950">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-body-9 text-neutral-600">{description}</AlertDialogDescription>
        </AlertDialogHeader>
      </AlertDialogContent>
    </AlertDialog>
  );
}
