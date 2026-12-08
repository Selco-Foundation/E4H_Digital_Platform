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
  // The Attention frame's solid pale yellow circle.
  warning: { Icon: CircleAlert, className: "bg-[#FFFBD7] text-warning-100" },
  // The Ticket Submitted frame's solid pale green circle.
  success: { Icon: CircleCheck, className: "bg-[#E7F9EB] text-success-100" },
};

interface StatusDialogProps {
  open: boolean;
  tone: keyof typeof TONES;
  title: string;
  children: ReactNode;
  /** The buttons, centred under the text. */
  actions: ReactNode;
  /** 440px instead of 367px: the Ticket Submitted frame is wider than Attention. */
  wide?: boolean;
}

/**
 * A centred message with a round status icon, as in the Attention and Ticket Submitted frames:
 * a white card with 24px corners, a 60px icon circle and a 20px title.
 */
export function StatusDialog({ open, tone, title, children, actions, wide }: StatusDialogProps) {
  const { Icon, className } = TONES[tone];

  return (
    <AlertDialog open={open}>
      <AlertDialogContent
        className={cn(
          "max-w-[calc(100%-2rem)] gap-6 rounded-[24px] bg-neutral-25 p-6",
          wide ? "sm:max-w-[440px]" : "sm:max-w-[367px]",
        )}
      >
        <AlertDialogHeader className="items-center gap-3 text-center sm:text-center">
          <span className={cn("flex size-[60px] items-center justify-center rounded-full", className)}>
            <Icon className="size-[30px]" aria-hidden="true" />
          </span>
          <AlertDialogTitle className="text-h7 text-neutral-950">{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 text-body-9 text-neutral-600">{children}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row justify-center gap-3 sm:justify-center">{actions}</AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
