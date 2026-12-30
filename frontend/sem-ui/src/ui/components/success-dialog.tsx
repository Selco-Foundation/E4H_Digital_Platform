import type { ReactNode } from "react";
import { CircleCheckBigIcon } from "./icons";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";

interface SuccessDialogProps {
  open: boolean;
  /** Already translated, e.g. "Project Created". */
  title: string;
  /** The lines under the title, each its own element. */
  children: ReactNode;
  /** The buttons, centred under the text. */
  actions: ReactNode;
}

/*
 * Style guide success modal ("Ticket Submitted"): a 441px white card, 1px #E4E4E7 border, 24px
 * corners, 20px 24px padding. A 60px #E7F9EB circle holding a 36px check-circle drawn 2.5px in
 * #1A6B2F; 16px below it the title in 20/30 semibold #1C1C1C, then each line 4px apart in 14/21
 * medium #51525C, all centred; the buttons 28px below the text.
 */
export function SuccessDialog({ open, title, children, actions }: Readonly<SuccessDialogProps>) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent className="max-w-[calc(100%-2rem)] gap-7 rounded-[24px] border border-[#E4E4E7] bg-[#FFFFFF] px-6 py-5 sm:max-w-[441px]">
        <AlertDialogHeader className="items-center gap-4 text-center sm:text-center">
          <span className="flex size-[60px] items-center justify-center rounded-full bg-[#E7F9EB]">
            <CircleCheckBigIcon className="size-9 text-[#1A6B2F]" strokeWidth={2.5} aria-hidden="true" />
          </span>
          <div className="flex w-full flex-col gap-1">
            <AlertDialogTitle className="text-h7 text-[#1C1C1C]">{title}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="flex flex-col gap-1 text-body-10 text-[#51525C]">{children}</div>
            </AlertDialogDescription>
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row justify-center gap-3 sm:justify-center">{actions}</AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
