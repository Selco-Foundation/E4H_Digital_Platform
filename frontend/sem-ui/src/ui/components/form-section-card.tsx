import { type IconComponent } from "./icons";
import type { ReactNode } from "react";

interface FormSectionCardProps {
  icon: IconComponent;
  title: string;
  description?: string;
  titleClassName?: string;
  divider?: boolean;
  children: ReactNode;
}

export function FormSectionCard({
  icon: Icon,
  title,
  description,
  titleClassName,
  divider,
  children,
}: FormSectionCardProps) {
  return (
    <section className="sem-card p-6">
      <div className={divider ? "flex items-center gap-3" : "mb-6 flex items-center gap-3"}>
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
      {divider ? <hr className="my-4 border-t border-border" /> : null}
      {children}
    </section>
  );
}
