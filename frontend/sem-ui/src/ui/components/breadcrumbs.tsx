import { Link } from "@tanstack/react-router";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "./ui/breadcrumb";

export interface BreadcrumbEntry {
  label: string;
  to?: string;
  search?: Record<string, unknown>;
}

interface BreadcrumbsProps {
  items: BreadcrumbEntry[];
}

/**
 * Module-agnostic breadcrumb trail — every module renders its own trail through this. The design's
 * look: earlier steps in Neutral_500, a "/" between steps, the current page in Neutral_950.
 */
export function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <Breadcrumb>
      <BreadcrumbList className="gap-2 text-neutral-500 sm:gap-2">
        {items.flatMap((item, index) => {
          const nodes = [];

          if (index > 0) {
            nodes.push(
              <BreadcrumbSeparator key={`sep-${index}`} className="text-lg leading-none">
                /
              </BreadcrumbSeparator>,
            );
          }

          nodes.push(
            <BreadcrumbItem key={`item-${index}`}>
              {item.to ? (
                <BreadcrumbLink asChild>
                  <Link to={item.to} search={item.search}>
                    {item.label}
                  </Link>
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage className="text-neutral-950">{item.label}</BreadcrumbPage>
              )}
            </BreadcrumbItem>,
          );

          return nodes;
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
