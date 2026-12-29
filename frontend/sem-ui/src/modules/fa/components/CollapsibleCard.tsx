import { ChevronDownIcon, cn, type IconComponent } from "@/ui";
import { useId, useState, type ReactNode } from "react";

interface CollapsibleCardProps {
  icon: IconComponent;
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** A details card that opens and closes from its header. */
export function CollapsibleCard({ icon: Icon, title, defaultOpen = false, children }: CollapsibleCardProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <section className="sem-card border border-neutral-200 p-4 md:py-6">
      <h2>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={contentId}
          onClick={() => setIsOpen(!isOpen)}
          className="flex w-full cursor-pointer items-center gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-primary-100"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-primary-100 bg-primary-50 text-primary-600">
            <Icon strokeWidth={1.5} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 text-body-8 text-neutral-950">{title}</span>
          <ChevronDownIcon
            className={cn("size-5 shrink-0 text-primary-500 transition-transform", isOpen && "rotate-180")}
            aria-hidden="true"
          />
        </button>
      </h2>
      <div id={contentId} hidden={!isOpen} className="mt-4 border-t border-border pt-4">
        {isOpen ? children : null}
      </div>
    </section>
  );
}
