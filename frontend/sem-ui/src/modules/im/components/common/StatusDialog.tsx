import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  cn,
} from "@/ui";
import { CircleAlert, CircleCheck } from "lucide-react";
import type { ReactNode } from "react";

const TONES = {
  warning: { Icon: CircleAlert, className: "bg-warning-100/15 text-warning-100" },
  success: { Icon: CircleCheck, className: "bg-success-100/15 text-success-100" },
};

interface StatusDialogProps {
  open: boolean;
  tone: keyof typeof TONES;
  title: string;
  children: ReactNode;
  /** The buttons, centred under the text. */
  actions: ReactNode;
}

/** A centred message with a round status icon, as in the Attention and Ticket Submitted frames. */
export function StatusDialog({ open, tone, title, children, actions }: StatusDialogProps) {
  const { Icon, className } = TONES[tone];

  return (
    <AlertDialog open={open}>
      <AlertDialogContent className="max-w-[calc(100%-2rem)] gap-6 rounded-2xl p-6 sm:max-w-md">
        <AlertDialogHeader className="items-center gap-3 text-center sm:text-center">
          <span className={cn("flex size-12 items-center justify-center rounded-full", className)}>
            <Icon className="size-7" aria-hidden="true" />
          </span>
          <AlertDialogTitle className="text-h6 text-neutral-950">{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 text-body-9 text-neutral-700">{children}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row justify-center gap-3 sm:justify-center">{actions}</AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
