import { type IconComponent } from "./icons";
import type { ReactNode } from "react";

interface FormSectionCardProps {
  icon: IconComponent;
  title: string;
  description?: string;
  titleClassName?: string;
  divider?: boolean;
  /** A button beside the title, at the header's far end (below it on narrow screens). */
  action?: ReactNode;
  children: ReactNode;
}

export function FormSectionCard({
  icon: Icon,
  title,
  description,
  titleClassName,
  divider,
  action,
  children,
}: FormSectionCardProps) {
  const heading = (
    <div className="flex items-center gap-3">
      {/* Round 40px icon badge (Primary_50 fill, Primary_100 border), centred on the title block. */}
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-primary-100 bg-primary-50 text-primary-600">
        <Icon strokeWidth={1.5} aria-hidden="true" />
      </span>
      <div>
        <h2 className={titleClassName ?? "text-body-5 text-foreground"}>{title}</h2>
        {description ? (
          <p className="text-body-9 text-muted-foreground">{description}</p>
        ) : null}
      </div>
    </div>
  );

  return (
    <section className="sem-card p-6">
      <div className={divider ? undefined : "mb-6"}>
        {action ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {heading}
            <div className="shrink-0">{action}</div>
          </div>
        ) : (
          heading
        )}
      </div>
      {divider ? <hr className="my-4 border-t border-border" /> : null}
      {children}
    </section>
  );
}
