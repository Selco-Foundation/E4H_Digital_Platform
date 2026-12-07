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
  const alignmentClass = description ? "items-start" : "items-center";

  return (
    <section className="sem-card p-6">
      <div className={divider ? `flex ${alignmentClass} gap-3` : `mb-6 flex ${alignmentClass} gap-3`}>
        <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
          <Icon className="size-5" aria-hidden="true" />
        </div>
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
