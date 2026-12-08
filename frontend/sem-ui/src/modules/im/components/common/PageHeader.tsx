import { Link } from "@tanstack/react-router";
import { Fragment, type ReactNode } from "react";

export interface PageHeaderCrumb {
  label: string;
  /** Omit for the current page, which is always the last crumb. */
  to?: string;
}

interface PageHeaderProps {
  title: ReactNode;
  breadcrumbs?: PageHeaderCrumb[];
  /** Page-level actions, top right (e.g. "Raise Ticket"). */
  actions?: ReactNode;
}

/** Title, "Home / …" breadcrumb trail and actions at the top of every IM page (Figma header). */
export function PageHeader({ title, breadcrumbs = [], actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 md:items-start">
      <div className="min-w-0 space-y-1">
        {/* The mobile frames show only the breadcrumb trail; the title stays for screen readers. */}
        <h1 className="sr-only text-neutral-950 md:not-sr-only md:text-h5">{title}</h1>
        {breadcrumbs.length ? (
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-x-2 text-body-9">
              {breadcrumbs.map((crumb, index) => (
                <Fragment key={`${crumb.label}-${index}`}>
                  {index > 0 ? (
                    <li aria-hidden="true" className="text-neutral-400">
                      /
                    </li>
                  ) : null}
                  <li>
                    {crumb.to ? (
                      <Link to={crumb.to} className="text-neutral-500 hover:text-primary-500">
                        {crumb.label}
                      </Link>
                    ) : (
                      <span aria-current="page" className="text-neutral-950">
                        {crumb.label}
                      </span>
                    )}
                  </li>
                </Fragment>
              ))}
            </ol>
          </nav>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-3">{actions}</div> : null}
    </header>
  );
}
