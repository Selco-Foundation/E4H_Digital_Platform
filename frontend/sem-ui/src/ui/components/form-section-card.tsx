import { cn } from "@/ui/lib/utils";
import { type IconComponent } from "./icons";
import type { ReactNode } from "react";

interface FormSectionCardProps {
  /** Left out on pages whose cards have a plain heading. */
  icon?: IconComponent;
  title: string;
  description?: string;
  titleClassName?: string;
  divider?: boolean;
  /** Extra classes for the card itself. */
  className?: string;
  /** A control at the right of the header, e.g. Edit. */
  action?: ReactNode;
  children: ReactNode;
}

export function FormSectionCard({
  icon: Icon,
  title,
  description,
  titleClassName,
  divider,
  className,
  action,
  children,
}: FormSectionCardProps) {
  return (
    <section className={cn("sem-card p-6", className)}>
      <div className={divider ? "flex items-center gap-3" : "mb-6 flex items-center gap-3"}>
        {/* Round 40px icon badge (Primary_50 fill, Primary_100 border), centred on the title block. */}
        {Icon ? (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-primary-100 bg-primary-50 text-primary-600">
            <Icon strokeWidth={1.5} aria-hidden="true" />
          </span>
        ) : null}
        <div>
          <h2 className={titleClassName ?? "text-body-5 text-foreground"}>{title}</h2>
          {description ? (
            <p className="text-body-9 text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="ml-auto shrink-0">{action}</div> : null}
      </div>
      {divider ? <hr className="my-4 border-t border-border" /> : null}
      {children}
    </section>
  );
}
