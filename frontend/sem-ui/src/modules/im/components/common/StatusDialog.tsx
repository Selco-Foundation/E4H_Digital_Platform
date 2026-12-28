import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  cn,
  ResolvedStatIcon,
} from "@/ui";
import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

const TONES = {
  // The Attention frame's solid pale yellow circle, with a 30px icon in it.
  warning: { Icon: CircleAlert, className: "bg-[#FFFBD7] text-warning-100", iconClassName: "size-[30px]" },
  // The Ticket Submitted frame's check on a pale green circle: the Resolved stat icon, drawn at 60px.
  success: { Icon: ResolvedStatIcon, className: "", iconClassName: "size-[60px]" },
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
 * a white card with 24px corners and 20px padding, a 60px icon circle and a 20px title, 28px above the buttons.
 */
export function StatusDialog({ open, tone, title, children, actions, wide }: StatusDialogProps) {
  const { Icon, className, iconClassName } = TONES[tone];

  return (
    <AlertDialog open={open}>
      <AlertDialogContent
        className={cn(
          "max-w-[calc(100%-2rem)] gap-7 rounded-[24px] bg-neutral-25 p-5",
          wide ? "sm:max-w-[440px]" : "sm:max-w-[367px]",
        )}
      >
        {/* The frame's spacing: 16px under the icon, 4px between the title and each line of text. */}
        <AlertDialogHeader className="items-center gap-1 text-center sm:text-center">
          <span className={cn("mb-3 flex size-[60px] items-center justify-center rounded-full", className)}>
            <Icon className={iconClassName} aria-hidden="true" />
          </span>
          <AlertDialogTitle className="text-h7 text-neutral-950">{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-1 text-body-9 text-neutral-600">{children}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row justify-center gap-3 sm:justify-center">{actions}</AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
