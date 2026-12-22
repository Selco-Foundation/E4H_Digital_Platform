import { ChevronDown } from "lucide-react";
import { Accordion as AccordionPrimitive } from "radix-ui";
import type { ReactNode } from "react";
import { Button } from "@/ui/components/ui/button";
import { Skeleton } from "@/ui/components/ui/skeleton";

interface ReviewSectionCardProps {
  id: string;
  title: string;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  /** Beside the title, e.g. "Add rejection reason". */
  headerAction?: ReactNode;
  /** Below the header whether open or not, e.g. the reasons given for this section. */
  chips?: ReactNode;
  isLoading?: boolean;
  /** Shown instead of the body when its content failed to load. */
  error?: { message: string; retryLabel: string; onRetry: () => void };
  children?: ReactNode;
}

/**
 * One part of a report under review (an asset, a document, a photo): a card whose title opens and
 * closes its content, which the caller may load only once it is opened.
 */
export function ReviewSectionCard({
  id,
  title,
  expanded,
  onExpandedChange,
  headerAction,
  chips,
  isLoading = false,
  error,
  children,
}: ReviewSectionCardProps) {
  return (
    <AccordionPrimitive.Root
      type="single"
      collapsible
      value={expanded ? id : ""}
      onValueChange={(value) => onExpandedChange(value === id)}
      className="rounded-xl border border-neutral-200 bg-neutral-25 px-6 shadow-default"
    >
      <AccordionPrimitive.Item value={id}>
        <AccordionPrimitive.Header className="flex items-center justify-between gap-3 py-4">
          <AccordionPrimitive.Trigger className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left text-body-8 text-neutral-950 outline-none focus-visible:ring-2 focus-visible:ring-primary-100 [&[data-state=open]>svg]:rotate-180">
            <span className="min-w-0 wrap-anywhere">{title}</span>
            <ChevronDown className="size-5 shrink-0 text-neutral-300 transition-transform" aria-hidden="true" />
          </AccordionPrimitive.Trigger>
          {headerAction}
        </AccordionPrimitive.Header>
        {chips ? <div className="pb-4">{chips}</div> : null}
        <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
          <div className="border-t border-neutral-200 py-5">
            {isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : error ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-failure-100/40 bg-failure-100/5 p-4 text-body-9 text-failure-100">
                <span>{error.message}</span>
                <Button type="button" variant="outline" size="sm" onClick={error.onRetry}>
                  {error.retryLabel}
                </Button>
              </div>
            ) : (
              children
            )}
          </div>
        </AccordionPrimitive.Content>
      </AccordionPrimitive.Item>
    </AccordionPrimitive.Root>
  );
}
