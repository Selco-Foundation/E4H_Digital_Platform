import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface StepCardProps {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  /** The Back / Next buttons. Ticket Summary's cards leave it out, except Timeline's Reopen. */
  footer?: ReactNode;
}

/** One wizard step (or Ticket Summary card): an icon-and-title header, the content, and its buttons bottom right. */
export function StepCard({ icon: Icon, title, children, footer }: StepCardProps) {
  return (
    <section className="rounded-[12px] border border-neutral-200 bg-neutral-25 p-4 shadow-default md:py-6">
      <header className="flex items-center gap-3 border-b border-neutral-200 pb-3">
        <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-500">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <h2 className="text-body-8 text-neutral-950">{title}</h2>
      </header>
      <div className="space-y-5 pt-4">{children}</div>
      {footer ? <footer className="mt-6 flex justify-end gap-3">{footer}</footer> : null}
    </section>
  );
}

interface FieldProps {
  label: string;
  required?: boolean;
  /** Id of the control the label names; leave out for a group with its own legend. */
  htmlFor?: string;
  children: ReactNode;
  hint?: string;
  error?: string;
}

/** A labelled field, with an optional red asterisk, hint and error. */
export function Field({ label, required, htmlFor, children, hint, error }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-body-10 text-neutral-950">
        {label}
        {required ? <span className="ml-[3px] text-failure-100">*</span> : null}
      </label>
      {children}
      {hint ? <p className="text-body-12 text-neutral-500">{hint}</p> : null}
      {error ? (
        <p role="alert" className="text-body-12 text-failure-100">
          {error}
        </p>
      ) : null}
    </div>
  );
}
